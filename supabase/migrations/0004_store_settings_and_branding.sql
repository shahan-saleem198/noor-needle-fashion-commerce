-- Milestone 2 / Migration 0004 (DRAFT - DO NOT APPLY WITHOUT APPROVAL)
-- Supported Countries, Store Settings Compatibility & Seeding, Draft Theme Columns,
-- Verified Column Privileges, Status Protection & Onboarding RPCs

-- 1. Authoritative server-owned supported countries reference (ISO 3166-1 alpha-2)
--    If public.supported_countries already exists, validate schema before relying on it.
DO $$
DECLARE
  v_missing text[];
  v_has_pk boolean;
  v_has_code_check boolean;
BEGIN
  IF to_regclass('public.supported_countries') IS NULL THEN
    CREATE TABLE public.supported_countries (
      code char(2) PRIMARY KEY,
      name text NOT NULL,
      is_active boolean NOT NULL DEFAULT true,
      CONSTRAINT chk_supported_countries_code CHECK (code ~ '^[A-Z]{2}$')
    );
  ELSE
    SELECT array_agg(req.col_name)
    INTO v_missing
    FROM (
      VALUES
        ('code', 'character', 2, 'NO'),
        ('name', 'text', NULL::integer, 'NO'),
        ('is_active', 'boolean', NULL::integer, 'NO')
    ) AS req(col_name, expected_type, expected_len, expected_nullable)
    WHERE NOT EXISTS (
      SELECT 1
      FROM information_schema.columns c
      WHERE c.table_schema = 'public'
        AND c.table_name = 'supported_countries'
        AND c.column_name = req.col_name
        AND c.data_type = req.expected_type
        AND (req.expected_len IS NULL OR c.character_maximum_length = req.expected_len)
        AND c.is_nullable = req.expected_nullable
    );

    IF v_missing IS NOT NULL AND array_length(v_missing, 1) > 0 THEN
      RAISE EXCEPTION 'Incompatible existing public.supported_countries schema: missing or mismatched column(s): %',
        array_to_string(v_missing, ', ');
    END IF;

    SELECT EXISTS (
      SELECT 1
      FROM pg_constraint con
      JOIN pg_attribute att
        ON att.attrelid = con.conrelid
       AND att.attnum = ANY(con.conkey)
      WHERE con.conrelid = 'public.supported_countries'::regclass
        AND con.contype = 'p'
        AND array_length(con.conkey, 1) = 1
        AND att.attname = 'code'
    ) INTO v_has_pk;

    IF NOT v_has_pk THEN
      RAISE EXCEPTION 'Incompatible existing public.supported_countries schema: missing PRIMARY KEY on (code)';
    END IF;

    SELECT EXISTS (
      SELECT 1
      FROM pg_constraint con
      WHERE con.conrelid = 'public.supported_countries'::regclass
        AND con.contype = 'c'
        AND pg_get_constraintdef(con.oid) ~ 'code(\)::text)?\s*~\s*''\^\[A-Z\]\{2\}\$'''
    ) INTO v_has_code_check;

    IF NOT v_has_code_check THEN
      RAISE EXCEPTION 'Incompatible existing public.supported_countries schema: missing code format CHECK constraint';
    END IF;

    RAISE NOTICE 'Verified compatible existing public.supported_countries structure';
  END IF;
END;
$$;

INSERT INTO public.supported_countries (code, name, is_active)
VALUES
  ('PK', 'Pakistan', true),
  ('AE', 'United Arab Emirates', true),
  ('SA', 'Saudi Arabia', true),
  ('US', 'United States', true),
  ('GB', 'United Kingdom', true),
  ('CA', 'Canada', true),
  ('AU', 'Australia', true),
  ('DE', 'Germany', true),
  ('FR', 'France', true),
  ('IT', 'Italy', true),
  ('ES', 'Spain', true),
  ('NL', 'Netherlands', true),
  ('SE', 'Sweden', true),
  ('CH', 'Switzerland', true),
  ('TR', 'Turkey', true),
  ('SG', 'Singapore', true),
  ('MY', 'Malaysia', true),
  ('JP', 'Japan', true),
  ('KR', 'South Korea', true),
  ('NZ', 'New Zealand', true)
ON CONFLICT (code) DO NOTHING;

ALTER TABLE public.supported_countries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.supported_countries FROM PUBLIC, anon;
GRANT SELECT ON public.supported_countries TO authenticated;

DROP POLICY IF EXISTS supported_countries_select_active ON public.supported_countries;
CREATE POLICY supported_countries_select_active
  ON public.supported_countries
  FOR SELECT
  TO authenticated
  USING (is_active = true);

-- 2. Business Profile & Store Settings (1:1 with tenants)
--    If public.store_settings already exists, verify exact columns, types, nullability,
--    PK, tenants(id) ON DELETE CASCADE FK, supported_countries(code) FK, and CHECK constraints.
DO $$
DECLARE
  v_missing text[];
  v_has_pk boolean;
  v_has_tenant_fk boolean;
  v_has_country_fk boolean;
  v_has_tagline_chk boolean;
  v_has_desc_chk boolean;
  v_has_country_chk boolean;
BEGIN
  IF to_regclass('public.store_settings') IS NULL THEN
    CREATE TABLE public.store_settings (
      tenant_id uuid PRIMARY KEY,
      tagline text NOT NULL DEFAULT '',
      description text NOT NULL DEFAULT '',
      support_email text,
      support_phone text,
      country_code char(2),
      timezone text NOT NULL DEFAULT 'UTC',
      business_address jsonb NOT NULL DEFAULT '{}'::jsonb,
      social_links jsonb NOT NULL DEFAULT '{}'::jsonb,
      seo_config jsonb NOT NULL DEFAULT '{}'::jsonb,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT fk_store_settings_tenant FOREIGN KEY (tenant_id)
        REFERENCES public.tenants(id) ON DELETE CASCADE,
      CONSTRAINT fk_store_settings_country FOREIGN KEY (country_code)
        REFERENCES public.supported_countries(code),
      CONSTRAINT chk_store_settings_tagline_len CHECK (char_length(tagline) <= 160),
      CONSTRAINT chk_store_settings_description_len CHECK (char_length(description) <= 2000),
      CONSTRAINT chk_store_settings_country_code CHECK (country_code IS NULL OR country_code ~ '^[A-Z]{2}$')
    );
  ELSE
    SELECT array_agg(req.col_name)
    INTO v_missing
    FROM (
      VALUES
        ('tenant_id', 'uuid', NULL::integer, 'NO'),
        ('tagline', 'text', NULL::integer, 'NO'),
        ('description', 'text', NULL::integer, 'NO'),
        ('support_email', 'text', NULL::integer, 'YES'),
        ('support_phone', 'text', NULL::integer, 'YES'),
        ('country_code', 'character', 2, 'YES'),
        ('timezone', 'text', NULL::integer, 'NO'),
        ('business_address', 'jsonb', NULL::integer, 'NO'),
        ('social_links', 'jsonb', NULL::integer, 'NO'),
        ('seo_config', 'jsonb', NULL::integer, 'NO'),
        ('created_at', 'timestamp with time zone', NULL::integer, 'NO'),
        ('updated_at', 'timestamp with time zone', NULL::integer, 'NO')
    ) AS req(col_name, expected_type, expected_len, expected_nullable)
    WHERE NOT EXISTS (
      SELECT 1
      FROM information_schema.columns c
      WHERE c.table_schema = 'public'
        AND c.table_name = 'store_settings'
        AND c.column_name = req.col_name
        AND c.data_type = req.expected_type
        AND (req.expected_len IS NULL OR c.character_maximum_length = req.expected_len)
        AND c.is_nullable = req.expected_nullable
    );

    IF v_missing IS NOT NULL AND array_length(v_missing, 1) > 0 THEN
      RAISE EXCEPTION 'Incompatible existing public.store_settings schema: missing or mismatched column(s): %',
        array_to_string(v_missing, ', ');
    END IF;

    SELECT EXISTS (
      SELECT 1
      FROM pg_constraint con
      JOIN pg_attribute att
        ON att.attrelid = con.conrelid
       AND att.attnum = ANY(con.conkey)
      WHERE con.conrelid = 'public.store_settings'::regclass
        AND con.contype = 'p'
        AND array_length(con.conkey, 1) = 1
        AND att.attname = 'tenant_id'
    ) INTO v_has_pk;

    IF NOT v_has_pk THEN
      RAISE EXCEPTION 'Incompatible existing public.store_settings schema: missing PRIMARY KEY on (tenant_id)';
    END IF;

    SELECT EXISTS (
      SELECT 1
      FROM pg_constraint con
      JOIN pg_attribute src_att
        ON src_att.attrelid = con.conrelid
       AND src_att.attnum = con.conkey[1]
      JOIN pg_attribute ref_att
        ON ref_att.attrelid = con.confrelid
       AND ref_att.attnum = con.confkey[1]
      WHERE con.conrelid = 'public.store_settings'::regclass
        AND con.contype = 'f'
        AND con.confrelid = 'public.tenants'::regclass
        AND con.confdeltype = 'c'
        AND array_length(con.conkey, 1) = 1
        AND array_length(con.confkey, 1) = 1
        AND src_att.attname = 'tenant_id'
        AND ref_att.attname = 'id'
    ) INTO v_has_tenant_fk;

    IF NOT v_has_tenant_fk THEN
      RAISE EXCEPTION 'Incompatible existing public.store_settings schema: missing FK (tenant_id) -> public.tenants(id) ON DELETE CASCADE';
    END IF;

    SELECT EXISTS (
      SELECT 1
      FROM pg_constraint con
      JOIN pg_attribute src_att
        ON src_att.attrelid = con.conrelid
       AND src_att.attnum = con.conkey[1]
      JOIN pg_attribute ref_att
        ON ref_att.attrelid = con.confrelid
       AND ref_att.attnum = con.confkey[1]
      WHERE con.conrelid = 'public.store_settings'::regclass
        AND con.contype = 'f'
        AND con.confrelid = 'public.supported_countries'::regclass
        AND array_length(con.conkey, 1) = 1
        AND array_length(con.confkey, 1) = 1
        AND src_att.attname = 'country_code'
        AND ref_att.attname = 'code'
    ) INTO v_has_country_fk;

    IF NOT v_has_country_fk THEN
      RAISE EXCEPTION 'Incompatible existing public.store_settings schema: missing FK (country_code) -> public.supported_countries(code)';
    END IF;

    SELECT EXISTS (
      SELECT 1
      FROM pg_constraint con
      WHERE con.conrelid = 'public.store_settings'::regclass
        AND con.contype = 'c'
        AND pg_get_constraintdef(con.oid) ~ 'char_length\(tagline\)\s*<=\s*160'
    ) INTO v_has_tagline_chk;

    SELECT EXISTS (
      SELECT 1
      FROM pg_constraint con
      WHERE con.conrelid = 'public.store_settings'::regclass
        AND con.contype = 'c'
        AND pg_get_constraintdef(con.oid) ~ 'char_length\(description\)\s*<=\s*2000'
    ) INTO v_has_desc_chk;

    SELECT EXISTS (
      SELECT 1
      FROM pg_constraint con
      WHERE con.conrelid = 'public.store_settings'::regclass
        AND con.contype = 'c'
        AND pg_get_constraintdef(con.oid) ~ 'country_code(\)::text)?\s*~\s*''\^\[A-Z\]\{2\}\$'''
    ) INTO v_has_country_chk;

    IF NOT (v_has_tagline_chk AND v_has_desc_chk AND v_has_country_chk) THEN
      RAISE EXCEPTION 'Incompatible existing public.store_settings schema: missing required CHECK constraint(s) on tagline, description, or country_code';
    END IF;

    RAISE NOTICE 'Verified compatible existing public.store_settings structure; preserving existing data';
  END IF;
END;
$$;

DROP TRIGGER IF EXISTS trg_store_settings_updated_at ON public.store_settings;
CREATE TRIGGER trg_store_settings_updated_at
  BEFORE UPDATE ON public.store_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 3. Add persisted draft theme columns on public.tenants without altering existing published theme_config
ALTER TABLE public.tenants
  ADD COLUMN IF NOT EXISTS draft_theme_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS theme_updated_at timestamptz;

-- 4. Non-destructive, idempotent backfill of store_settings for existing tenants
INSERT INTO public.store_settings (tenant_id)
SELECT t.id
FROM public.tenants t
ON CONFLICT (tenant_id) DO NOTHING;

-- 5. RLS & Privileges for public.store_settings
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.store_settings FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON public.store_settings TO authenticated;

DROP POLICY IF EXISTS store_settings_select_members ON public.store_settings;
CREATE POLICY store_settings_select_members
  ON public.store_settings
  FOR SELECT
  TO authenticated
  USING (
    public.is_tenant_member(tenant_id)
    OR public.is_platform_admin()
  );

DROP POLICY IF EXISTS store_settings_insert_owner_or_admin ON public.store_settings;
CREATE POLICY store_settings_insert_owner_or_admin
  ON public.store_settings
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_tenant_member(tenant_id, ARRAY['owner', 'admin'])
    AND EXISTS (
      SELECT 1
      FROM public.tenants t
      WHERE t.id = tenant_id
        AND t.status = 'active'
    )
  );

DROP POLICY IF EXISTS store_settings_update_owner_or_admin ON public.store_settings;
CREATE POLICY store_settings_update_owner_or_admin
  ON public.store_settings
  FOR UPDATE
  TO authenticated
  USING (
    public.is_tenant_member(tenant_id, ARRAY['owner', 'admin'])
    AND EXISTS (
      SELECT 1
      FROM public.tenants t
      WHERE t.id = tenant_id
        AND t.status = 'active'
    )
  )
  WITH CHECK (
    public.is_tenant_member(tenant_id, ARRAY['owner', 'admin'])
    AND EXISTS (
      SELECT 1
      FROM public.tenants t
      WHERE t.id = tenant_id
        AND t.status = 'active'
    )
  );

-- 6. Explicit column-level UPDATE privilege reset, re-grant, and verification on public.tenants
--    Audit against 0003: only one UPDATE policy (tenants_update_owner_or_admin) exists on public.tenants.
DO $$
DECLARE
  v_col record;
  v_approved constant text[] := ARRAY[
    'name',
    'custom_domain',
    'currency',
    'theme_config',
    'draft_theme_config',
    'theme_updated_at'
  ];
  v_extra_grantee record;
BEGIN
  EXECUTE 'REVOKE UPDATE ON public.tenants FROM PUBLIC, anon, authenticated';

  -- Explicitly revoke column-level UPDATE privileges on every column of public.tenants
  FOR v_col IN
    SELECT attname
    FROM pg_attribute
    WHERE attrelid = 'public.tenants'::regclass
      AND attnum > 0
      AND NOT attisdropped
  LOOP
    EXECUTE format(
      'REVOKE UPDATE (%I) ON public.tenants FROM PUBLIC, anon, authenticated',
      v_col.attname
    );
  END LOOP;

  -- Also fail if any non-privileged custom role holds table or column UPDATE grants on public.tenants
  FOR v_extra_grantee IN
    SELECT DISTINCT grantee
    FROM (
      SELECT grantee FROM information_schema.table_privileges
      WHERE table_schema = 'public' AND table_name = 'tenants' AND privilege_type = 'UPDATE'
      UNION ALL
      SELECT grantee FROM information_schema.column_privileges
      WHERE table_schema = 'public' AND table_name = 'tenants' AND privilege_type = 'UPDATE'
    ) privs
    WHERE grantee NOT IN ('postgres', 'supabase_admin', 'service_role', 'authenticated')
  LOOP
    RAISE EXCEPTION 'Unexpected UPDATE privilege on public.tenants held by role "%" — audit grants manually',
      v_extra_grantee.grantee;
  END LOOP;

  -- Grant UPDATE strictly on approved mutable columns for authenticated
  EXECUTE 'GRANT UPDATE (name, custom_domain, currency, theme_config, draft_theme_config, theme_updated_at) ON public.tenants TO authenticated';

  -- Verify final effective privileges on every column of public.tenants
  FOR v_col IN
    SELECT attname
    FROM pg_attribute
    WHERE attrelid = 'public.tenants'::regclass
      AND attnum > 0
      AND NOT attisdropped
  LOOP
    IF has_column_privilege('anon', 'public.tenants', v_col.attname, 'UPDATE') THEN
      RAISE EXCEPTION 'Privilege verification failed: anon still has UPDATE on public.tenants.%', v_col.attname;
    END IF;

    IF v_col.attname = ANY(v_approved) THEN
      IF NOT has_column_privilege('authenticated', 'public.tenants', v_col.attname, 'UPDATE') THEN
        RAISE EXCEPTION 'Privilege verification failed: authenticated missing expected UPDATE on public.tenants.%', v_col.attname;
      END IF;
    ELSE
      IF has_column_privilege('authenticated', 'public.tenants', v_col.attname, 'UPDATE') THEN
        RAISE EXCEPTION 'Privilege verification failed: authenticated unexpectedly retains UPDATE on public.tenants.%', v_col.attname;
      END IF;
    END IF;
  END LOOP;
END;
$$;

DROP POLICY IF EXISTS tenants_update_owner_or_admin ON public.tenants;
CREATE POLICY tenants_update_owner_or_admin
  ON public.tenants
  FOR UPDATE
  TO authenticated
  USING (
    public.is_tenant_member(id, ARRAY['owner', 'admin'])
    AND status = 'active'
  )
  WITH CHECK (
    public.is_tenant_member(id, ARRAY['owner', 'admin'])
    AND status = 'active'
  );

-- 7. SECURITY INVOKER trigger protecting store status transitions
CREATE OR REPLACE FUNCTION public.protect_tenant_status_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_is_platform_operator boolean;
  v_is_authorized_owner_rpc boolean;
BEGIN
  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  -- Path A: True SQL Editor / migration / service_role operator (unspoofable by authenticated)
  v_is_platform_operator :=
    (session_user IN ('postgres', 'supabase_admin') AND current_user IN ('postgres', 'supabase_admin'))
    OR (current_user = 'service_role');

  -- Path B: Executed inside postgres-owned set_tenant_status() RPC by verified tenant owner
  v_is_authorized_owner_rpc :=
    current_user IN ('postgres', 'supabase_admin')
    AND COALESCE(current_setting('app.tenant_status_rpc', true), '') = '1'
    AND OLD.id = NEW.id
    AND OLD.status IN ('active', 'archived')
    AND NEW.status IN ('active', 'archived')
    AND public.is_tenant_member(OLD.id, ARRAY['owner']);

  IF NOT (v_is_platform_operator OR v_is_authorized_owner_rpc) THEN
    RAISE EXCEPTION 'Forbidden: unauthorized store status transition'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_tenant_status_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_tenant_status_change ON public.tenants;
CREATE TRIGGER trg_protect_tenant_status_change
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_tenant_status_change();

-- 8. Owner-only RPC for active <-> archived status transitions (explicit NULL guards)
CREATE OR REPLACE FUNCTION public.set_tenant_status(
  p_tenant_id uuid,
  p_status text
)
RETURNS public.tenants
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_current_status text;
  v_tenant public.tenants;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  IF p_tenant_id IS NULL THEN
    RAISE EXCEPTION 'Tenant ID is required'
      USING ERRCODE = '22023';
  END IF;

  IF p_status IS NULL OR p_status NOT IN ('active', 'archived') THEN
    RAISE EXCEPTION 'Invalid target status: must be active or archived'
      USING ERRCODE = '22023';
  END IF;

  SELECT t.status
  INTO v_current_status
  FROM public.tenants t
  WHERE t.id = p_tenant_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Tenant not found'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_current_status = 'suspended' THEN
    RAISE EXCEPTION 'Forbidden: suspended stores cannot be reactivated by tenant owners'
      USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_tenant_member(p_tenant_id, ARRAY['owner']) THEN
    RAISE EXCEPTION 'Forbidden: only a tenant owner may change store status'
      USING ERRCODE = '42501';
  END IF;

  PERFORM set_config('app.tenant_status_rpc', '1', true);

  UPDATE public.tenants
  SET status = p_status
  WHERE id = p_tenant_id
  RETURNING * INTO v_tenant;

  PERFORM set_config('app.tenant_status_rpc', '0', true);

  RETURN v_tenant;
END;
$$;

REVOKE ALL ON FUNCTION public.set_tenant_status(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_tenant_status(uuid, text) TO authenticated;

-- 9. Exact 3-arg create_tenant_with_owner() from 0002 (lines 108-152),
--    preserving signature, validations, normalization, SECURITY DEFINER, search_path,
--    and grants verbatim, adding ONLY store_settings seeding.
CREATE OR REPLACE FUNCTION public.create_tenant_with_owner(
  p_name text,
  p_slug text,
  p_currency char(3) DEFAULT 'USD'
)
RETURNS public.tenants
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_name text;
  v_slug text;
  v_currency char(3);
  v_tenant public.tenants;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = v_user_id) THEN
    RAISE EXCEPTION 'User profile not found'
      USING ERRCODE = '23503';
  END IF;

  v_name := trim(COALESCE(p_name, ''));
  v_slug := lower(trim(COALESCE(p_slug, '')));
  v_currency := upper(trim(COALESCE(p_currency, 'USD')))::char(3);

  INSERT INTO public.tenants (name, slug, currency, created_by)
  VALUES (v_name, v_slug, v_currency, v_user_id)
  RETURNING * INTO v_tenant;

  INSERT INTO public.tenant_memberships (tenant_id, user_id, role, invited_by)
  VALUES (v_tenant.id, v_user_id, 'owner', v_user_id);

  INSERT INTO public.store_settings (tenant_id)
  VALUES (v_tenant.id)
  ON CONFLICT (tenant_id) DO NOTHING;

  RETURN v_tenant;
END;
$$;

REVOKE ALL ON FUNCTION public.create_tenant_with_owner(text, text, char) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_tenant_with_owner(text, text, char) TO authenticated;

-- 10. Milestone 2 onboarding RPC: raw text inputs (no silent char(n) truncation),
--     explicit name/slug/currency/supported_countries validation, and server-owned preset mapping
CREATE OR REPLACE FUNCTION public.create_tenant_with_settings(
  p_name text,
  p_slug text,
  p_currency text,
  p_country_code text,
  p_theme_preset text DEFAULT 'minimalist'
)
RETURNS public.tenants
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
  v_name text;
  v_slug text;
  v_currency_raw text;
  v_country_raw text;
  v_preset_raw text;
  v_theme jsonb;
  v_tenant public.tenants;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = v_user_id) THEN
    RAISE EXCEPTION 'User profile not found'
      USING ERRCODE = '23503';
  END IF;

  IF p_name IS NULL OR p_slug IS NULL OR p_currency IS NULL OR p_country_code IS NULL THEN
    RAISE EXCEPTION 'Name, slug, currency, and country code are required'
      USING ERRCODE = '22023';
  END IF;

  v_name := trim(p_name);
  IF char_length(v_name) < 2 OR char_length(v_name) > 100 THEN
    RAISE EXCEPTION 'Store name must be between 2 and 100 characters'
      USING ERRCODE = '22023';
  END IF;

  v_slug := lower(trim(p_slug));
  IF v_slug !~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'
     OR position('--' in v_slug) > 0
     OR v_slug IN (
       'admin', 'api', 'app', 'auth', 'billing', 'dashboard',
       'login', 'onboarding', 'pricing', 'settings', 'signup', 'store', 'www'
     ) THEN
    RAISE EXCEPTION 'Invalid or reserved workspace slug'
      USING ERRCODE = '22023';
  END IF;

  v_currency_raw := upper(trim(p_currency));
  IF v_currency_raw !~ '^[A-Z]{3}$'
     OR v_currency_raw NOT IN ('PKR', 'USD', 'EUR', 'GBP', 'CAD', 'AED', 'SAR', 'AUD') THEN
    RAISE EXCEPTION 'Unsupported or invalid currency code'
      USING ERRCODE = '22023';
  END IF;

  v_country_raw := upper(trim(p_country_code));
  IF v_country_raw !~ '^[A-Z]{2}$'
     OR NOT EXISTS (
       SELECT 1
       FROM public.supported_countries sc
       WHERE sc.code = v_country_raw::char(2)
         AND sc.is_active = true
     ) THEN
    RAISE EXCEPTION 'Unsupported or invalid country code'
      USING ERRCODE = '22023';
  END IF;

  v_preset_raw := lower(trim(COALESCE(p_theme_preset, '')));
  v_theme := CASE v_preset_raw
    WHEN 'minimalist' THEN jsonb_build_object(
      'version', 1,
      'presetId', 'minimalist',
      'primaryColor', '#111111',
      'secondaryColor', '#F5F5F4',
      'accentColor', '#78716C',
      'backgroundColor', '#FFFFFF',
      'surfaceColor', '#FAFAF9',
      'textColor', '#111111',
      'mutedTextColor', '#57534E',
      'headingFont', 'Playfair Display',
      'bodyFont', 'Inter',
      'fontScale', 'standard',
      'headerStyle', 'minimal',
      'borderRadius', 'subtle',
      'cardAspectRatio', '3:4'
    )
    WHEN 'editorial' THEN jsonb_build_object(
      'version', 1,
      'presetId', 'editorial',
      'primaryColor', '#1C1917',
      'secondaryColor', '#F5EFE6',
      'accentColor', '#9A3412',
      'backgroundColor', '#FAF8F5',
      'surfaceColor', '#F3ECE1',
      'textColor', '#1C1917',
      'mutedTextColor', '#57534E',
      'headingFont', 'Cormorant Garamond',
      'bodyFont', 'Plus Jakarta Sans',
      'fontScale', 'editorial',
      'headerStyle', 'editorial',
      'borderRadius', 'none',
      'cardAspectRatio', '4:5'
    )
    WHEN 'luxury-noir' THEN jsonb_build_object(
      'version', 1,
      'presetId', 'luxury-noir',
      'primaryColor', '#FAF7F2',
      'secondaryColor', '#27272A',
      'accentColor', '#C9A96E',
      'backgroundColor', '#09090B',
      'surfaceColor', '#18181B',
      'textColor', '#FAF7F2',
      'mutedTextColor', '#A1A1AA',
      'headingFont', 'DM Serif Display',
      'bodyFont', 'DM Sans',
      'fontScale', 'editorial',
      'headerStyle', 'centered',
      'borderRadius', 'none',
      'cardAspectRatio', '3:4'
    )
    WHEN 'soft-linen' THEN jsonb_build_object(
      'version', 1,
      'presetId', 'soft-linen',
      'primaryColor', '#292524',
      'secondaryColor', '#E7E5E4',
      'accentColor', '#4D7C0F',
      'backgroundColor', '#FCFBF8',
      'surfaceColor', '#F5F2EB',
      'textColor', '#292524',
      'mutedTextColor', '#78716C',
      'headingFont', 'Plus Jakarta Sans',
      'bodyFont', 'Lato',
      'fontScale', 'standard',
      'headerStyle', 'centered',
      'borderRadius', 'rounded',
      'cardAspectRatio', '4:5'
    )
    ELSE NULL
  END;

  IF v_theme IS NULL THEN
    RAISE EXCEPTION 'Invalid theme preset specified'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.tenants (
    name,
    slug,
    currency,
    theme_config,
    draft_theme_config,
    theme_updated_at,
    created_by
  )
  VALUES (
    v_name,
    v_slug,
    v_currency_raw::char(3),
    v_theme,
    v_theme,
    now(),
    v_user_id
  )
  RETURNING * INTO v_tenant;

  INSERT INTO public.tenant_memberships (tenant_id, user_id, role, invited_by)
  VALUES (v_tenant.id, v_user_id, 'owner', v_user_id);

  INSERT INTO public.store_settings (tenant_id, country_code)
  VALUES (v_tenant.id, v_country_raw::char(2))
  ON CONFLICT (tenant_id) DO NOTHING;

  RETURN v_tenant;
END;
$$;

REVOKE ALL ON FUNCTION public.create_tenant_with_settings(text, text, text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_tenant_with_settings(text, text, text, text, text) TO authenticated;
