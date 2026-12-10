-- Milestone 2 / Migration 0005 (DRAFT - DO NOT APPLY WITHOUT APPROVAL)
-- Private Branding Staging Bucket + Verified Public Branding Bucket & Role-Aware Storage RLS Audit

-- 1. Safe text-based Storage authorization helper (avoids ::uuid cast errors on untrusted paths)
CREATE OR REPLACE FUNCTION public.can_manage_tenant_branding_path(p_object_name text)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_parts text[];
  v_filename text;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL OR p_object_name IS NULL OR p_object_name LIKE '%..%' OR p_object_name ~ '/$' THEN
    RETURN false;
  END IF;

  v_parts := storage.foldername(p_object_name);
  IF array_length(v_parts, 1) IS DISTINCT FROM 4 THEN
    RETURN false;
  END IF;

  IF v_parts[1] IS DISTINCT FROM 'tenants'
     OR v_parts[3] IS DISTINCT FROM 'branding'
     OR v_parts[4] NOT IN ('logo', 'favicon', 'hero') THEN
    RETURN false;
  END IF;

  v_filename := storage.filename(p_object_name);
  IF NULLIF(trim(COALESCE(v_filename, '')), '') IS NULL THEN
    RETURN false;
  END IF;

  -- Cast trusted tm.tenant_id::text instead of casting untrusted path segments to uuid
  RETURN EXISTS (
    SELECT 1
    FROM public.tenant_memberships tm
    JOIN public.tenants t ON t.id = tm.tenant_id
    WHERE tm.tenant_id::text = v_parts[2]
      AND tm.user_id = v_user_id
      AND tm.role IN ('owner', 'admin')
      AND t.status = 'active'
  );
END;
$$;

REVOKE ALL ON FUNCTION public.can_manage_tenant_branding_path(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_manage_tenant_branding_path(text) TO authenticated;

-- 2. Complete Storage Policy & Role-Inheritance Audit on storage.objects
--    Computes ALL roles that anon or authenticated inherit from (including PUBLIC and
--    transitive custom role memberships via pg_auth_members) and checks ALL permissive
--    INSERT, UPDATE, and ALL policies on storage.objects.
--    Aborts safely if any policy could allow direct client writes to tenant-public-media.
--    Preserves all unrelated single-bucket policies untouched.
DO $$
DECLARE
  v_rls_enabled boolean;
  v_effective_roles name[];
  v_pol record;
  v_expr text;
  v_single_other_bucket boolean;
BEGIN
  SELECT c.relrowsecurity
  INTO v_rls_enabled
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'storage'
    AND c.relname = 'objects';

  IF v_rls_enabled IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Aborting: storage.objects does not have Row-Level Security enabled';
  END IF;

  -- Check direct table-level privileges on storage.objects for PUBLIC/anon/authenticated?
  -- Note: RLS controls row access; still verify no unexpected BYPASSRLS role is inherited by anon/authenticated.
  IF EXISTS (
    WITH RECURSIVE inherited_roles AS (
      SELECT oid, rolname, rolbypassrls
      FROM pg_roles
      WHERE rolname IN ('anon', 'authenticated')
      UNION
      SELECT pr.oid, pr.rolname, pr.rolbypassrls
      FROM pg_auth_members m
      JOIN inherited_roles ir ON ir.oid = m.member
      JOIN pg_roles pr ON pr.oid = m.roleid
    )
    SELECT 1 FROM inherited_roles WHERE rolbypassrls = true
  ) THEN
    RAISE EXCEPTION 'Aborting: anon or authenticated inherits BYPASSRLS through role membership';
  END IF;

  WITH RECURSIVE effective_roles AS (
    SELECT oid, rolname
    FROM pg_roles
    WHERE rolname IN ('anon', 'authenticated')
    UNION
    SELECT pr.oid, pr.rolname
    FROM pg_auth_members m
    JOIN effective_roles er ON er.oid = m.member
    JOIN pg_roles pr ON pr.oid = m.roleid
  )
  SELECT array_agg(DISTINCT rolname)::name[] || ARRAY['public']::name[]
  INTO v_effective_roles
  FROM effective_roles;

  FOR v_pol IN
    SELECT policyname, permissive, roles, cmd, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND permissive = 'PERMISSIVE'
      AND cmd IN ('INSERT', 'UPDATE', 'ALL')
      AND roles && v_effective_roles
      AND policyname NOT IN (
        'tenant_branding_staging_insert',
        'tenant_public_media_insert',
        'tenant_public_media_update'
      )
  LOOP
    v_expr := COALESCE(v_pol.with_check, v_pol.qual, '');

    -- Conclusive pass ONLY if explicitly anchored to a single DIFFERENT bucket without OR.
    -- Note: for INSERT, with_check must be non-null; for UPDATE/ALL, BOTH qual (USING)
    -- and effective WITH CHECK (with_check or fallback qual) must be non-null and isolated.
    IF v_pol.cmd = 'INSERT' THEN
      v_single_other_bucket :=
        (v_pol.with_check IS NOT NULL)
        AND (v_pol.with_check ~ '^\(*bucket_id\s*=\s*''[^'']+''(::text)?')
        AND (v_pol.with_check NOT ILIKE '%tenant-public-media%')
        AND (v_pol.with_check NOT ILIKE '%tenant-branding-staging%')
        AND (v_pol.with_check !~* '\mOR\M');
    ELSE
      -- UPDATE or ALL: reject NULL USING (qual IS NULL) explicitly
      IF v_pol.qual IS NULL THEN
        v_single_other_bucket := false;
      ELSE
        v_single_other_bucket :=
          (v_pol.qual ~ '^\(*bucket_id\s*=\s*''[^'']+''(::text)?')
          AND (v_pol.qual NOT ILIKE '%tenant-public-media%')
          AND (v_pol.qual NOT ILIKE '%tenant-branding-staging%')
          AND (v_pol.qual !~* '\mOR\M')
          AND (v_expr ~ '^\(*bucket_id\s*=\s*''[^'']+''(::text)?')
          AND (v_expr NOT ILIKE '%tenant-public-media%')
          AND (v_expr NOT ILIKE '%tenant-branding-staging%')
          AND (v_expr !~* '\mOR\M');
      END IF;
    END IF;

    IF NOT v_single_other_bucket THEN
      RAISE EXCEPTION 'Aborting: permissive storage.objects policy "%" (cmd=%, roles=%) overlaps effective roles (%) and cannot be conclusively proven isolated from tenant-public-media. Audit manually.',
        v_pol.policyname, v_pol.cmd, v_pol.roles, v_effective_roles;
    END IF;
  END LOOP;
END;
$$;

-- 3. Inspect/provision PRIVATE staging bucket (tenant-branding-staging)
--    Enforces exact file_size_limit = 5242880 and exact safe raster MIME allowlist.
DO $$
DECLARE
  v_bucket storage.buckets%ROWTYPE;
  v_allowed constant text[] := ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
BEGIN
  SELECT *
  INTO v_bucket
  FROM storage.buckets
  WHERE id = 'tenant-branding-staging';

  IF NOT FOUND THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'tenant-branding-staging',
      'tenant-branding-staging',
      false,
      5242880,
      v_allowed
    );
  ELSE
    IF v_bucket.public IS DISTINCT FROM false THEN
      RAISE EXCEPTION 'Incompatible existing bucket tenant-branding-staging: public must be false';
    END IF;

    IF v_bucket.file_size_limit IS DISTINCT FROM 5242880 THEN
      RAISE EXCEPTION 'Incompatible existing bucket tenant-branding-staging: file_size_limit (%) must equal exact 5242880 bytes (5 MB)',
        v_bucket.file_size_limit;
    END IF;

    IF v_bucket.allowed_mime_types IS NULL
       OR NOT (v_bucket.allowed_mime_types @> v_allowed AND v_bucket.allowed_mime_types <@ v_allowed) THEN
      RAISE EXCEPTION 'Incompatible existing bucket tenant-branding-staging: allowed_mime_types must match exact safe raster allowlist (jpeg, png, webp, avif) and must not be NULL';
    END IF;

    RAISE NOTICE 'Preserving compatible existing tenant-branding-staging bucket configuration';
  END IF;
END;
$$;

-- 4. Inspect/provision PUBLIC verified branding bucket (tenant-public-media)
--    If bucket already exists and contains ANY objects, ABORT for manual audit.
--    Never infer verification from object paths or policy names.
DO $$
DECLARE
  v_bucket storage.buckets%ROWTYPE;
  v_allowed constant text[] := ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
  v_object_count bigint;
BEGIN
  SELECT *
  INTO v_bucket
  FROM storage.buckets
  WHERE id = 'tenant-public-media';

  IF NOT FOUND THEN
    INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    VALUES (
      'tenant-public-media',
      'tenant-public-media',
      true,
      5242880,
      v_allowed
    );
  ELSE
    IF v_bucket.public IS NOT TRUE THEN
      RAISE EXCEPTION 'Incompatible existing bucket tenant-public-media: public must be true';
    END IF;

    IF v_bucket.file_size_limit IS DISTINCT FROM 5242880 THEN
      RAISE EXCEPTION 'Incompatible existing bucket tenant-public-media: file_size_limit (%) must equal exact 5242880 bytes (5 MB)',
        v_bucket.file_size_limit;
    END IF;

    IF v_bucket.allowed_mime_types IS NULL
       OR NOT (v_bucket.allowed_mime_types @> v_allowed AND v_bucket.allowed_mime_types <@ v_allowed) THEN
      RAISE EXCEPTION 'Incompatible existing bucket tenant-public-media: allowed_mime_types must match exact safe raster allowlist (jpeg, png, webp, avif) and must not be NULL';
    END IF;

    SELECT count(*)
    INTO v_object_count
    FROM storage.objects
    WHERE bucket_id = 'tenant-public-media';

    IF v_object_count > 0 THEN
      RAISE EXCEPTION 'Aborting: existing bucket tenant-public-media already contains % object(s). Manual audit and explicit approval required before attaching public SELECT policy or reusing this bucket.',
        v_object_count;
    END IF;

    RAISE NOTICE 'Preserving empty, compatible existing tenant-public-media bucket configuration';
  END IF;
END;
$$;

-- 5. Storage RLS Policies: PRIVATE Staging Bucket (tenant-branding-staging)
--    Only active tenant owners/admins may read, upload into, or delete their own staging paths.
DROP POLICY IF EXISTS tenant_branding_staging_select ON storage.objects;
CREATE POLICY tenant_branding_staging_select
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'tenant-branding-staging'
    AND public.can_manage_tenant_branding_path(name)
  );

DROP POLICY IF EXISTS tenant_branding_staging_insert ON storage.objects;
CREATE POLICY tenant_branding_staging_insert
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'tenant-branding-staging'
    AND public.can_manage_tenant_branding_path(name)
  );

DROP POLICY IF EXISTS tenant_branding_staging_delete ON storage.objects;
CREATE POLICY tenant_branding_staging_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'tenant-branding-staging'
    AND public.can_manage_tenant_branding_path(name)
  );

-- 6. Storage RLS Policies: PUBLIC Verified Branding Bucket (tenant-public-media)
--    Public read for non-sensitive verified branding assets ONLY.
--    ZERO INSERT or UPDATE policies for authenticated/anon: unverified direct uploads
--    and overwrites are blocked at the Storage RLS layer. Only the server-side
--    verified promotion step (after magic-byte & dimension validation) may write here.
DROP POLICY IF EXISTS tenant_public_media_select ON storage.objects;
CREATE POLICY tenant_public_media_select
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'tenant-public-media');

DROP POLICY IF EXISTS tenant_public_media_insert ON storage.objects;
DROP POLICY IF EXISTS tenant_public_media_update ON storage.objects;

DROP POLICY IF EXISTS tenant_public_media_delete ON storage.objects;
CREATE POLICY tenant_public_media_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'tenant-public-media'
    AND public.can_manage_tenant_branding_path(name)
  );

-- 7. Post-policy verification: confirm zero permissive INSERT/UPDATE/ALL policies
--    covering effective roles of anon/authenticated can target tenant-public-media
DO $$
DECLARE
  v_effective_roles name[];
  v_pol record;
  v_expr text;
  v_single_other_bucket boolean;
BEGIN
  WITH RECURSIVE effective_roles AS (
    SELECT oid, rolname
    FROM pg_roles
    WHERE rolname IN ('anon', 'authenticated')
    UNION
    SELECT pr.oid, pr.rolname
    FROM pg_auth_members m
    JOIN effective_roles er ON er.oid = m.member
    JOIN pg_roles pr ON pr.oid = m.roleid
  )
  SELECT array_agg(DISTINCT rolname)::name[] || ARRAY['public']::name[]
  INTO v_effective_roles
  FROM effective_roles;

  FOR v_pol IN
    SELECT policyname, cmd, roles, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND permissive = 'PERMISSIVE'
      AND cmd IN ('INSERT', 'UPDATE', 'ALL')
      AND roles && v_effective_roles
      AND policyname <> 'tenant_branding_staging_insert'
  LOOP
    v_expr := COALESCE(v_pol.with_check, v_pol.qual, '');

    IF v_pol.cmd = 'INSERT' THEN
      v_single_other_bucket :=
        (v_pol.with_check IS NOT NULL)
        AND (v_pol.with_check ~ '^\(*bucket_id\s*=\s*''[^'']+''(::text)?')
        AND (v_pol.with_check NOT ILIKE '%tenant-public-media%')
        AND (v_pol.with_check NOT ILIKE '%tenant-branding-staging%')
        AND (v_pol.with_check !~* '\mOR\M');
    ELSE
      -- UPDATE or ALL: reject NULL USING (qual IS NULL) explicitly
      IF v_pol.qual IS NULL THEN
        v_single_other_bucket := false;
      ELSE
        v_single_other_bucket :=
          (v_pol.qual ~ '^\(*bucket_id\s*=\s*''[^'']+''(::text)?')
          AND (v_pol.qual NOT ILIKE '%tenant-public-media%')
          AND (v_pol.qual NOT ILIKE '%tenant-branding-staging%')
          AND (v_pol.qual !~* '\mOR\M')
          AND (v_expr ~ '^\(*bucket_id\s*=\s*''[^'']+''(::text)?')
          AND (v_expr NOT ILIKE '%tenant-public-media%')
          AND (v_expr NOT ILIKE '%tenant-branding-staging%')
          AND (v_expr !~* '\mOR\M');
      END IF;
    END IF;

    IF NOT v_single_other_bucket THEN
      RAISE EXCEPTION 'Post-policy verification failed: policy "%" (cmd=%) may permit direct writes to tenant-public-media',
        v_pol.policyname, v_pol.cmd;
    END IF;
  END LOOP;
END;
$$;
