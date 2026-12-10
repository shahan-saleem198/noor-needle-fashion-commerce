-- Milestone 1 / Migration 0003: Core Tenancy RLS Helper Functions & Policies

-- 1. Hardened RLS Helper Functions
CREATE OR REPLACE FUNCTION public.is_tenant_member(
  p_tenant_id uuid,
  p_roles text[] DEFAULT NULL
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tenant_memberships tm
    WHERE tm.tenant_id = p_tenant_id
      AND tm.user_id = auth.uid()
      AND (p_roles IS NULL OR tm.role = ANY(p_roles))
  );
$$;

REVOKE ALL ON FUNCTION public.is_tenant_member(uuid, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_tenant_member(uuid, text[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_platform_admin = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated;

-- 2. Enable RLS on Core Tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tenant_memberships ENABLE ROW LEVEL SECURITY;

-- Restrict direct table privileges for anon (no anonymous access in Milestone 1)
REVOKE ALL ON public.profiles FROM anon;
REVOKE ALL ON public.tenants FROM anon;
REVOKE ALL ON public.tenant_memberships FROM anon;

GRANT SELECT ON public.tenants TO authenticated;
GRANT UPDATE (name, custom_domain, currency, theme_config) ON public.tenants TO authenticated;
GRANT DELETE ON public.tenants TO authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.tenant_memberships TO authenticated;

-- 3. RLS Policies: profiles
CREATE POLICY profiles_select_self_or_teammate
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    id = auth.uid()
    OR public.is_platform_admin()
    OR EXISTS (
      SELECT 1
      FROM public.tenant_memberships my_m
      JOIN public.tenant_memberships target_m
        ON target_m.tenant_id = my_m.tenant_id
      WHERE my_m.user_id = auth.uid()
        AND target_m.user_id = public.profiles.id
    )
  );

CREATE POLICY profiles_update_self
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- 4. RLS Policies: tenants (Creation is strictly via create_tenant_with_owner RPC)
CREATE POLICY tenants_select_members
  ON public.tenants
  FOR SELECT
  TO authenticated
  USING (
    public.is_tenant_member(id)
    OR public.is_platform_admin()
  );

CREATE POLICY tenants_update_owner_or_admin
  ON public.tenants
  FOR UPDATE
  TO authenticated
  USING (public.is_tenant_member(id, ARRAY['owner', 'admin']))
  WITH CHECK (public.is_tenant_member(id, ARRAY['owner', 'admin']));

CREATE POLICY tenants_delete_owner_or_platform_admin
  ON public.tenants
  FOR DELETE
  TO authenticated
  USING (
    public.is_tenant_member(id, ARRAY['owner'])
    OR public.is_platform_admin()
  );

-- 5. RLS Policies: tenant_memberships
-- Only owners can assign, modify, or remove owners; admins can manage non-owner roles only.
CREATE POLICY memberships_select_same_tenant
  ON public.tenant_memberships
  FOR SELECT
  TO authenticated
  USING (
    public.is_tenant_member(tenant_id)
    OR public.is_platform_admin()
  );

CREATE POLICY memberships_insert_owner_or_admin
  ON public.tenant_memberships
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_tenant_member(tenant_id, ARRAY['owner'])
    OR (
      public.is_tenant_member(tenant_id, ARRAY['admin'])
      AND role IN ('admin', 'merchandiser', 'support')
    )
  );

CREATE POLICY memberships_update_owner_or_admin
  ON public.tenant_memberships
  FOR UPDATE
  TO authenticated
  USING (
    public.is_tenant_member(tenant_id, ARRAY['owner'])
    OR (
      public.is_tenant_member(tenant_id, ARRAY['admin'])
      AND role <> 'owner'
    )
  )
  WITH CHECK (
    public.is_tenant_member(tenant_id, ARRAY['owner'])
    OR (
      public.is_tenant_member(tenant_id, ARRAY['admin'])
      AND role IN ('admin', 'merchandiser', 'support')
    )
  );

CREATE POLICY memberships_delete_owner_or_admin
  ON public.tenant_memberships
  FOR DELETE
  TO authenticated
  USING (
    public.is_tenant_member(tenant_id, ARRAY['owner'])
    OR (
      public.is_tenant_member(tenant_id, ARRAY['admin'])
      AND role <> 'owner'
    )
  );

-- 6. Scoped RPC to add an existing registered user to a tenant by email without exposing profiles globally
CREATE OR REPLACE FUNCTION public.add_tenant_member_by_email(
  p_tenant_id uuid,
  p_email text,
  p_role text
)
RETURNS public.tenant_memberships
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_caller_id uuid;
  v_target_user_id uuid;
  v_normalized_email text;
  v_membership public.tenant_memberships;
BEGIN
  v_caller_id := auth.uid();
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required'
      USING ERRCODE = '42501';
  END IF;

  IF NOT public.is_tenant_member(p_tenant_id, ARRAY['owner', 'admin']) THEN
    RAISE EXCEPTION 'Forbidden: insufficient tenant permissions'
      USING ERRCODE = '42501';
  END IF;

  IF p_role NOT IN ('owner', 'admin', 'merchandiser', 'support') THEN
    RAISE EXCEPTION 'Invalid role specified'
      USING ERRCODE = '22023';
  END IF;

  -- Admins cannot assign owner privileges
  IF p_role = 'owner' AND NOT public.is_tenant_member(p_tenant_id, ARRAY['owner']) THEN
    RAISE EXCEPTION 'Forbidden: only an owner can assign the owner role'
      USING ERRCODE = '42501';
  END IF;

  v_normalized_email := lower(trim(COALESCE(p_email, '')));
  SELECT p.id
  INTO v_target_user_id
  FROM public.profiles p
  WHERE lower(p.email) = v_normalized_email
  LIMIT 1;

  IF v_target_user_id IS NULL THEN
    RAISE EXCEPTION 'No registered user found with that email address'
      USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.tenant_memberships (tenant_id, user_id, role, invited_by)
  VALUES (p_tenant_id, v_target_user_id, p_role, v_caller_id)
  RETURNING * INTO v_membership;

  RETURN v_membership;
END;
$$;

REVOKE ALL ON FUNCTION public.add_tenant_member_by_email(uuid, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_tenant_member_by_email(uuid, text, text) TO authenticated;
