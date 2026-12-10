-- Milestone 1 / Migration 0002: Tenants, Memberships, Last-Owner Safeguard & Atomic Onboarding RPC

-- 1. Tenants (Fashion Brands / Stores)
CREATE TABLE public.tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  custom_domain text UNIQUE,
  domain_verified boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active',
  plan_tier text NOT NULL DEFAULT 'starter',
  currency char(3) NOT NULL DEFAULT 'USD',
  theme_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_tenants_slug_format CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'),
  CONSTRAINT chk_tenants_name_len CHECK (char_length(trim(name)) BETWEEN 2 AND 100),
  CONSTRAINT chk_tenants_status CHECK (status IN ('active', 'suspended', 'archived')),
  CONSTRAINT chk_tenants_plan_tier CHECK (plan_tier IN ('starter', 'growth', 'enterprise')),
  CONSTRAINT chk_tenants_currency CHECK (currency ~ '^[A-Z]{3}$')
);

CREATE INDEX idx_tenants_custom_domain
  ON public.tenants (custom_domain)
  WHERE custom_domain IS NOT NULL;

CREATE TRIGGER trg_tenants_updated_at
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 2. Tenant Memberships & RBAC Roles
CREATE TABLE public.tenant_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role text NOT NULL,
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_tenant_memberships_tenant_user UNIQUE (tenant_id, user_id),
  CONSTRAINT chk_tenant_memberships_role CHECK (role IN ('owner', 'admin', 'merchandiser', 'support'))
);

CREATE INDEX idx_tenant_memberships_user_id ON public.tenant_memberships (user_id);
CREATE INDEX idx_tenant_memberships_tenant_role ON public.tenant_memberships (tenant_id, role);

CREATE TRIGGER trg_tenant_memberships_updated_at
  BEFORE UPDATE ON public.tenant_memberships
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- 3. Transactional safeguard protecting the last tenant owner against concurrent deletion or demotion
CREATE OR REPLACE FUNCTION public.protect_last_tenant_owner()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_other_owners integer;
  v_tenant_exists boolean;
BEGIN
  IF OLD.role = 'owner' AND (
    TG_OP = 'DELETE'
    OR NEW.role IS DISTINCT FROM 'owner'
    OR NEW.tenant_id IS DISTINCT FROM OLD.tenant_id
  ) THEN
    -- Serialize owner changes per tenant across concurrent transactions
    PERFORM pg_advisory_xact_lock(hashtext(OLD.tenant_id::text));

    -- Allow cascading deletion when the parent tenant itself is being deleted
    SELECT EXISTS (
      SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id
    ) INTO v_tenant_exists;

    IF v_tenant_exists THEN
      SELECT count(*)
      INTO v_other_owners
      FROM public.tenant_memberships tm
      WHERE tm.tenant_id = OLD.tenant_id
        AND tm.role = 'owner'
        AND tm.id <> OLD.id;

      IF v_other_owners = 0 THEN
        RAISE EXCEPTION 'Cannot remove or demote the last owner of a tenant'
          USING ERRCODE = '23514';
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.protect_last_tenant_owner() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER trg_protect_last_tenant_owner
  BEFORE UPDATE OR DELETE ON public.tenant_memberships
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_last_tenant_owner();

-- 4. Atomic Tenant Creation + Owner Assignment RPC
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

  RETURN v_tenant;
END;
$$;

REVOKE ALL ON FUNCTION public.create_tenant_with_owner(text, text, char) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_tenant_with_owner(text, text, char) TO authenticated;
