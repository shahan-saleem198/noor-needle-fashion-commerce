-- SHAHCART Neon PostgreSQL Unified Schema (PostgreSQL 16/18 compatible)
-- Clean replacement for Supabase Auth + PostgREST schema without colliding with neon_auth.*

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Standard updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- 2. App-owned authentication tables (PBKDF2-SHA256 hashes + hashed opaque sessions)
CREATE TABLE IF NOT EXISTS public.auth_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  password_hash text NOT NULL,
  full_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_auth_users_email_lower CHECK (email = lower(trim(email)))
);

CREATE TRIGGER trg_auth_users_updated_at
  BEFORE UPDATE ON public.auth_users
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.app_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.auth_users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_app_sessions_user_id ON public.app_sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_app_sessions_expires_at ON public.app_sessions (expires_at);

-- 3. User profiles mirroring auth_users
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES public.auth_users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text,
  avatar_url text,
  is_platform_admin boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_profiles_email_lower ON public.profiles (lower(email));

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Supported countries reference
CREATE TABLE IF NOT EXISTS public.supported_countries (
  code char(2) PRIMARY KEY,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  CONSTRAINT chk_supported_countries_code CHECK (code ~ '^[A-Z]{2}$')
);

INSERT INTO public.supported_countries (code, name, is_active) VALUES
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

-- 5. Tenants (Fashion Brands / Stores)
CREATE TABLE IF NOT EXISTS public.tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  custom_domain text UNIQUE,
  domain_verified boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active',
  plan_tier text NOT NULL DEFAULT 'starter',
  currency char(3) NOT NULL DEFAULT 'USD',
  theme_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  draft_theme_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  theme_updated_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_tenants_slug_format CHECK (slug ~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'),
  CONSTRAINT chk_tenants_name_len CHECK (char_length(trim(name)) BETWEEN 2 AND 100),
  CONSTRAINT chk_tenants_status CHECK (status IN ('active', 'suspended', 'archived')),
  CONSTRAINT chk_tenants_plan_tier CHECK (plan_tier IN ('starter', 'growth', 'enterprise')),
  CONSTRAINT chk_tenants_currency CHECK (currency ~ '^[A-Z]{3}$')
);

CREATE INDEX IF NOT EXISTS idx_tenants_custom_domain
  ON public.tenants (custom_domain)
  WHERE custom_domain IS NOT NULL;

CREATE TRIGGER trg_tenants_updated_at
  BEFORE UPDATE ON public.tenants
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Store settings (1:1 with tenants)
CREATE TABLE IF NOT EXISTS public.store_settings (
  tenant_id uuid PRIMARY KEY REFERENCES public.tenants(id) ON DELETE CASCADE,
  tagline text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  support_email text,
  support_phone text,
  country_code char(2) REFERENCES public.supported_countries(code),
  timezone text NOT NULL DEFAULT 'UTC',
  business_address jsonb NOT NULL DEFAULT '{}'::jsonb,
  social_links jsonb NOT NULL DEFAULT '{}'::jsonb,
  seo_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_store_settings_tagline_len CHECK (char_length(tagline) <= 160),
  CONSTRAINT chk_store_settings_description_len CHECK (char_length(description) <= 2000),
  CONSTRAINT chk_store_settings_country_code CHECK (country_code IS NULL OR country_code ~ '^[A-Z]{2}$')
);

CREATE TRIGGER trg_store_settings_updated_at
  BEFORE UPDATE ON public.store_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 7. Tenant memberships & RBAC roles
CREATE TABLE IF NOT EXISTS public.tenant_memberships (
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

CREATE INDEX IF NOT EXISTS idx_tenant_memberships_user_id ON public.tenant_memberships (user_id);
CREATE INDEX IF NOT EXISTS idx_tenant_memberships_tenant_role ON public.tenant_memberships (tenant_id, role);

CREATE TRIGGER trg_tenant_memberships_updated_at
  BEFORE UPDATE ON public.tenant_memberships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Last-owner transactional safeguard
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
    PERFORM pg_advisory_xact_lock(hashtext(OLD.tenant_id::text));
    SELECT EXISTS (SELECT 1 FROM public.tenants t WHERE t.id = OLD.tenant_id) INTO v_tenant_exists;
    IF v_tenant_exists THEN
      SELECT count(*) INTO v_other_owners
      FROM public.tenant_memberships tm
      WHERE tm.tenant_id = OLD.tenant_id AND tm.role = 'owner' AND tm.id <> OLD.id;
      IF v_other_owners = 0 THEN
        RAISE EXCEPTION 'Cannot remove or demote the last owner of a tenant'
          USING ERRCODE = '23514';
      END IF;
    END IF;
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_protect_last_tenant_owner
  BEFORE UPDATE OR DELETE ON public.tenant_memberships
  FOR EACH ROW EXECUTE FUNCTION public.protect_last_tenant_owner();

-- 8. Product catalog
CREATE TABLE IF NOT EXISTS public.products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 160),
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 10000),
  price numeric(12, 2) NOT NULL CHECK (price >= 0),
  compare_at_price numeric(12, 2),
  sku text NOT NULL CHECK (char_length(trim(sku)) BETWEEN 1 AND 100),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  inventory_quantity integer NOT NULL DEFAULT 0 CHECK (inventory_quantity >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT products_compare_at_price_check CHECK (compare_at_price IS NULL OR compare_at_price >= price),
  CONSTRAINT products_tenant_id_id_key UNIQUE (tenant_id, id),
  CONSTRAINT products_tenant_slug_key UNIQUE (tenant_id, slug),
  CONSTRAINT products_tenant_sku_key UNIQUE (tenant_id, sku)
);

CREATE TABLE IF NOT EXISTS public.collections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 160),
  slug text NOT NULL CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 5000),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'archived')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT collections_tenant_id_id_key UNIQUE (tenant_id, id),
  CONSTRAINT collections_tenant_slug_key UNIQUE (tenant_id, slug)
);

CREATE TABLE IF NOT EXISTS public.product_collections (
  tenant_id uuid NOT NULL,
  product_id uuid NOT NULL,
  collection_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_collections_pkey PRIMARY KEY (tenant_id, product_id, collection_id),
  CONSTRAINT product_collections_product_fkey FOREIGN KEY (tenant_id, product_id)
    REFERENCES public.products (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT product_collections_collection_fkey FOREIGN KEY (tenant_id, collection_id)
    REFERENCES public.collections (tenant_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  product_id uuid NOT NULL,
  image_url text NOT NULL CHECK (image_url ~ '^https://[^[:space:]]+$'),
  alt_text text NOT NULL DEFAULT '' CHECK (char_length(alt_text) <= 500),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_images_product_fkey FOREIGN KEY (tenant_id, product_id)
    REFERENCES public.products (tenant_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS products_tenant_status_created_idx ON public.products (tenant_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS products_tenant_name_idx ON public.products (tenant_id, name);
CREATE INDEX IF NOT EXISTS collections_tenant_status_created_idx ON public.collections (tenant_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS product_collections_tenant_collection_idx ON public.product_collections (tenant_id, collection_id, product_id);
CREATE INDEX IF NOT EXISTS product_images_tenant_product_sort_idx ON public.product_images (tenant_id, product_id, sort_order, created_at);

CREATE TRIGGER products_set_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER collections_set_updated_at BEFORE UPDATE ON public.collections FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 9. Carts & orders
CREATE TABLE IF NOT EXISTS public.store_carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  session_token_hash text NOT NULL CHECK (session_token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_carts_tenant_id_id_key UNIQUE (tenant_id, id),
  CONSTRAINT store_carts_tenant_session_key UNIQUE (tenant_id, session_token_hash)
);

CREATE TABLE IF NOT EXISTS public.store_cart_items (
  tenant_id uuid NOT NULL,
  cart_id uuid NOT NULL,
  product_id uuid NOT NULL,
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_cart_items_pkey PRIMARY KEY (tenant_id, cart_id, product_id),
  CONSTRAINT store_cart_items_cart_fkey FOREIGN KEY (tenant_id, cart_id)
    REFERENCES public.store_carts (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT store_cart_items_product_fkey FOREIGN KEY (tenant_id, product_id)
    REFERENCES public.products (tenant_id, id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS public.store_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE RESTRICT,
  order_number text NOT NULL UNIQUE DEFAULT ('AF-' || upper(encode(gen_random_bytes(8), 'hex'))),
  idempotency_key uuid NOT NULL,
  customer_session_hash text NOT NULL CHECK (customer_session_hash ~ '^[0-9a-f]{64}$'),
  customer_name text NOT NULL CHECK (char_length(trim(customer_name)) BETWEEN 1 AND 160),
  customer_phone text NOT NULL CHECK (char_length(trim(customer_phone)) BETWEEN 7 AND 30),
  customer_email text NOT NULL CHECK (char_length(customer_email) BETWEEN 3 AND 254),
  address_line1 text NOT NULL CHECK (char_length(trim(address_line1)) BETWEEN 1 AND 200),
  address_line2 text NOT NULL DEFAULT '' CHECK (char_length(address_line2) <= 200),
  city text NOT NULL CHECK (char_length(trim(city)) BETWEEN 1 AND 100),
  region text NOT NULL DEFAULT '' CHECK (char_length(region) <= 100),
  postal_code text NOT NULL DEFAULT '' CHECK (char_length(postal_code) <= 32),
  country_code char(2) NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  currency char(3) NOT NULL CHECK (currency ~ '^[A-Z]{3}$'),
  subtotal numeric(14, 2) NOT NULL CHECK (subtotal >= 0),
  shipping_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (shipping_amount = 0),
  tax_amount numeric(14, 2) NOT NULL DEFAULT 0 CHECK (tax_amount = 0),
  total_amount numeric(14, 2) NOT NULL CHECK (total_amount = subtotal + shipping_amount + tax_amount),
  status text NOT NULL DEFAULT 'awaiting_payment'
    CHECK (status IN ('awaiting_payment', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled')),
  payment_status text NOT NULL DEFAULT 'not_configured'
    CHECK (payment_status IN ('not_configured', 'pending', 'paid', 'failed', 'refunded')),
  payment_provider text,
  payment_reference text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_orders_tenant_id_id_key UNIQUE (tenant_id, id),
  CONSTRAINT store_orders_idempotency_key UNIQUE (tenant_id, idempotency_key),
  CONSTRAINT store_orders_tenant_order_number_key UNIQUE (tenant_id, order_number),
  CONSTRAINT store_orders_paid_has_verification_check
    CHECK (payment_status <> 'paid' OR (NULLIF(trim(payment_provider), '') IS NOT NULL AND NULLIF(trim(payment_reference), '') IS NOT NULL))
);

CREATE TABLE IF NOT EXISTS public.store_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  order_id uuid NOT NULL,
  product_id uuid NOT NULL,
  product_name text NOT NULL CHECK (char_length(product_name) BETWEEN 1 AND 160),
  sku text NOT NULL CHECK (char_length(sku) BETWEEN 1 AND 100),
  unit_price numeric(12, 2) NOT NULL CHECK (unit_price >= 0),
  quantity integer NOT NULL CHECK (quantity BETWEEN 1 AND 99),
  line_total numeric(14, 2) NOT NULL CHECK (line_total = unit_price * quantity),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_order_items_order_fkey FOREIGN KEY (tenant_id, order_id)
    REFERENCES public.store_orders (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT store_order_items_product_fkey FOREIGN KEY (tenant_id, product_id)
    REFERENCES public.products (tenant_id, id) ON DELETE RESTRICT,
  CONSTRAINT store_order_items_tenant_order_product_key UNIQUE (tenant_id, order_id, product_id)
);

CREATE INDEX IF NOT EXISTS store_cart_items_tenant_cart_idx ON public.store_cart_items (tenant_id, cart_id);
CREATE INDEX IF NOT EXISTS store_orders_tenant_created_idx ON public.store_orders (tenant_id, created_at DESC);
CREATE INDEX IF NOT EXISTS store_orders_tenant_status_created_idx ON public.store_orders (tenant_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS store_order_items_tenant_order_idx ON public.store_order_items (tenant_id, order_id);

CREATE TRIGGER store_carts_set_updated_at BEFORE UPDATE ON public.store_carts FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER store_cart_items_set_updated_at BEFORE UPDATE ON public.store_cart_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER store_orders_set_updated_at BEFORE UPDATE ON public.store_orders FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 10. Atomic public storefront & commerce RPCs
CREATE OR REPLACE FUNCTION public.get_public_store_by_slug(p_slug text)
RETURNS TABLE (id uuid, slug text, name text, currency char(3))
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT t.id, t.slug, t.name, t.currency
  FROM public.tenants AS t
  WHERE t.slug = p_slug AND t.status = 'active'
  LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public._get_or_create_store_cart(
  p_slug text,
  p_session_token text,
  p_create boolean
)
RETURNS TABLE (tenant_id uuid, cart_id uuid, session_hash text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_tenant_id uuid;
  v_hash text;
  v_cart_id uuid;
BEGIN
  IF p_slug IS NULL OR p_slug !~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'
     OR p_session_token IS NULL OR p_session_token !~ '^[A-Za-z0-9_-]{40,128}$' THEN
    RAISE EXCEPTION 'Invalid storefront cart session' USING ERRCODE = '22023';
  END IF;

  SELECT t.id INTO v_tenant_id FROM public.tenants t WHERE t.slug = p_slug AND t.status = 'active';
  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'Store unavailable' USING ERRCODE = 'P0002';
  END IF;

  v_hash := encode(public.digest(p_session_token, 'sha256'), 'hex');
  IF p_create THEN
    INSERT INTO public.store_carts (tenant_id, session_token_hash)
    VALUES (v_tenant_id, v_hash)
    ON CONFLICT (tenant_id, session_token_hash) DO NOTHING;
  END IF;

  SELECT c.id INTO v_cart_id FROM public.store_carts c
  WHERE c.tenant_id = v_tenant_id AND c.session_token_hash = v_hash;

  IF v_cart_id IS NOT NULL THEN
    RETURN QUERY SELECT v_tenant_id, v_cart_id, v_hash;
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_public_store_cart(p_slug text, p_session_token text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_tenant_id uuid;
  v_cart_id uuid;
  v_hash text;
  v_items jsonb;
  v_count integer;
  v_subtotal numeric(14, 2);
  v_can_checkout boolean;
BEGIN
  SELECT h.tenant_id, h.cart_id, h.session_hash INTO v_tenant_id, v_cart_id, v_hash
  FROM public._get_or_create_store_cart(p_slug, p_session_token, false) h;

  IF v_cart_id IS NULL THEN
    RETURN jsonb_build_object('items', '[]'::jsonb, 'item_count', 0, 'subtotal', 0, 'can_checkout', false);
  END IF;

  SELECT
    COALESCE(jsonb_agg(jsonb_build_object(
      'product_id', p.id, 'product_slug', p.slug, 'name', p.name, 'sku', p.sku,
      'unit_price', p.price, 'quantity', ci.quantity, 'line_total', p.price * ci.quantity,
      'inventory_quantity', p.inventory_quantity,
      'available', (p.status = 'active' AND p.inventory_quantity >= ci.quantity)
    ) ORDER BY p.name), '[]'::jsonb),
    COALESCE(sum(ci.quantity), 0)::integer,
    COALESCE(sum(p.price * ci.quantity), 0)::numeric(14, 2),
    COALESCE(bool_and(p.status = 'active' AND p.inventory_quantity >= ci.quantity), false)
  INTO v_items, v_count, v_subtotal, v_can_checkout
  FROM public.store_cart_items ci
  JOIN public.products p ON p.tenant_id = ci.tenant_id AND p.id = ci.product_id
  WHERE ci.tenant_id = v_tenant_id AND ci.cart_id = v_cart_id;

  RETURN jsonb_build_object('items', v_items, 'item_count', v_count, 'subtotal', v_subtotal, 'can_checkout', v_can_checkout);
END;
$$;

CREATE OR REPLACE FUNCTION public.set_public_store_cart_item(
  p_slug text, p_session_token text, p_product_id uuid, p_quantity integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_tenant_id uuid;
  v_cart_id uuid;
  v_product_status text;
  v_inventory integer;
BEGIN
  IF p_product_id IS NULL OR p_quantity IS NULL OR p_quantity NOT BETWEEN 1 AND 99 THEN
    RAISE EXCEPTION 'Choose a quantity between 1 and 99' USING ERRCODE = '22023';
  END IF;
  SELECT h.tenant_id, h.cart_id INTO v_tenant_id, v_cart_id
  FROM public._get_or_create_store_cart(p_slug, p_session_token, true) h;
  SELECT p.status, p.inventory_quantity INTO v_product_status, v_inventory
  FROM public.products p WHERE p.tenant_id = v_tenant_id AND p.id = p_product_id FOR UPDATE;
  IF NOT FOUND OR v_product_status <> 'active' THEN
    RAISE EXCEPTION 'This product is no longer available' USING ERRCODE = 'P0002';
  END IF;
  IF v_inventory < p_quantity THEN
    RAISE EXCEPTION 'The requested quantity is not available' USING ERRCODE = '23514';
  END IF;
  INSERT INTO public.store_cart_items (tenant_id, cart_id, product_id, quantity)
  VALUES (v_tenant_id, v_cart_id, p_product_id, p_quantity)
  ON CONFLICT (tenant_id, cart_id, product_id)
  DO UPDATE SET quantity = EXCLUDED.quantity, updated_at = now();
  RETURN public.get_public_store_cart(p_slug, p_session_token);
END;
$$;

CREATE OR REPLACE FUNCTION public.add_public_store_cart_item(
  p_slug text, p_session_token text, p_product_id uuid, p_quantity integer DEFAULT 1
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_tenant_id uuid;
  v_cart_id uuid;
  v_product_status text;
  v_inventory integer;
  v_result_quantity integer;
BEGIN
  IF p_product_id IS NULL OR p_quantity IS NULL OR p_quantity NOT BETWEEN 1 AND 99 THEN
    RAISE EXCEPTION 'Choose a quantity between 1 and 99' USING ERRCODE = '22023';
  END IF;
  SELECT h.tenant_id, h.cart_id INTO v_tenant_id, v_cart_id
  FROM public._get_or_create_store_cart(p_slug, p_session_token, true) h;
  SELECT p.status, p.inventory_quantity INTO v_product_status, v_inventory
  FROM public.products p WHERE p.tenant_id = v_tenant_id AND p.id = p_product_id FOR UPDATE;
  IF NOT FOUND OR v_product_status <> 'active' THEN
    RAISE EXCEPTION 'This product is no longer available' USING ERRCODE = 'P0002';
  END IF;
  INSERT INTO public.store_cart_items (tenant_id, cart_id, product_id, quantity)
  VALUES (v_tenant_id, v_cart_id, p_product_id, p_quantity)
  ON CONFLICT (tenant_id, cart_id, product_id)
  DO UPDATE SET quantity = public.store_cart_items.quantity + EXCLUDED.quantity, updated_at = now()
  WHERE public.store_cart_items.quantity + EXCLUDED.quantity <= LEAST(99, v_inventory)
  RETURNING quantity INTO v_result_quantity;
  IF NOT FOUND OR v_result_quantity > v_inventory THEN
    RAISE EXCEPTION 'The requested quantity is not available' USING ERRCODE = '23514';
  END IF;
  RETURN public.get_public_store_cart(p_slug, p_session_token);
END;
$$;

CREATE OR REPLACE FUNCTION public.remove_public_store_cart_item(
  p_slug text, p_session_token text, p_product_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_tenant_id uuid;
  v_cart_id uuid;
BEGIN
  IF p_product_id IS NULL THEN
    RAISE EXCEPTION 'Product is required' USING ERRCODE = '22023';
  END IF;
  SELECT h.tenant_id, h.cart_id INTO v_tenant_id, v_cart_id
  FROM public._get_or_create_store_cart(p_slug, p_session_token, false) h;
  IF v_cart_id IS NOT NULL THEN
    DELETE FROM public.store_cart_items ci
    WHERE ci.tenant_id = v_tenant_id AND ci.cart_id = v_cart_id AND ci.product_id = p_product_id;
  END IF;
  RETURN public.get_public_store_cart(p_slug, p_session_token);
END;
$$;

CREATE OR REPLACE FUNCTION public.create_public_store_order(
  p_slug text, p_session_token text, p_idempotency_key uuid,
  p_customer_name text, p_customer_phone text, p_customer_email text,
  p_address_line1 text, p_address_line2 text, p_city text,
  p_region text, p_postal_code text, p_country_code text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_tenant_id uuid;
  v_cart_id uuid;
  v_hash text;
  v_currency char(3);
  v_order public.store_orders%ROWTYPE;
  v_existing public.store_orders%ROWTYPE;
  v_item record;
  v_subtotal numeric(14, 2) := 0;
  v_items_count integer := 0;
  v_rows integer := 0;
BEGIN
  SELECT t.id, t.currency INTO v_tenant_id, v_currency
  FROM public.tenants t WHERE t.slug = p_slug AND t.status = 'active';
  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'Store unavailable' USING ERRCODE = 'P0002';
  END IF;
  v_hash := encode(public.digest(p_session_token, 'sha256'), 'hex');

  SELECT o.* INTO v_existing FROM public.store_orders o
  WHERE o.tenant_id = v_tenant_id AND o.idempotency_key = p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object('id', v_existing.id, 'order_number', v_existing.order_number,
      'status', v_existing.status, 'payment_status', v_existing.payment_status, 'total', v_existing.total_amount);
  END IF;

  SELECT c.id INTO v_cart_id FROM public.store_carts c
  WHERE c.tenant_id = v_tenant_id AND c.session_token_hash = v_hash FOR UPDATE;
  IF v_cart_id IS NULL THEN
    RAISE EXCEPTION 'Your cart is empty' USING ERRCODE = 'P0002';
  END IF;

  FOR v_item IN
    SELECT p.id, p.name, p.sku, p.price, p.inventory_quantity, p.status, ci.quantity
    FROM public.store_cart_items ci
    JOIN public.products p ON p.tenant_id = ci.tenant_id AND p.id = ci.product_id
    WHERE ci.tenant_id = v_tenant_id AND ci.cart_id = v_cart_id
    ORDER BY p.id FOR UPDATE OF p
  LOOP
    v_items_count := v_items_count + 1;
    IF v_item.status <> 'active' THEN
      RAISE EXCEPTION 'A cart product is no longer active' USING ERRCODE = '23514';
    END IF;
    IF v_item.inventory_quantity < v_item.quantity THEN
      RAISE EXCEPTION 'A cart product no longer has the requested quantity' USING ERRCODE = '23514';
    END IF;
    v_subtotal := v_subtotal + v_item.price * v_item.quantity;
  END LOOP;

  IF v_items_count = 0 THEN
    RAISE EXCEPTION 'Your cart is empty' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.store_orders (
    tenant_id, idempotency_key, customer_session_hash, customer_name, customer_phone,
    customer_email, address_line1, address_line2, city, region, postal_code, country_code,
    currency, subtotal, total_amount, status, payment_status
  ) VALUES (
    v_tenant_id, p_idempotency_key, v_hash, trim(p_customer_name), trim(p_customer_phone),
    lower(trim(p_customer_email)), trim(p_address_line1), COALESCE(p_address_line2, ''), trim(p_city),
    COALESCE(p_region, ''), COALESCE(p_postal_code, ''), upper(trim(p_country_code))::char(2),
    v_currency, v_subtotal, v_subtotal, 'awaiting_payment', 'not_configured'
  ) RETURNING * INTO v_order;

  INSERT INTO public.store_order_items (
    tenant_id, order_id, product_id, product_name, sku, unit_price, quantity, line_total
  )
  SELECT ci.tenant_id, v_order.id, p.id, p.name, p.sku, p.price, ci.quantity, p.price * ci.quantity
  FROM public.store_cart_items ci
  JOIN public.products p ON p.tenant_id = ci.tenant_id AND p.id = ci.product_id
  WHERE ci.tenant_id = v_tenant_id AND ci.cart_id = v_cart_id;

  UPDATE public.products p
  SET inventory_quantity = p.inventory_quantity - ci.quantity
  FROM public.store_cart_items ci
  WHERE ci.tenant_id = v_tenant_id AND ci.cart_id = v_cart_id
    AND p.tenant_id = ci.tenant_id AND p.id = ci.product_id
    AND p.status = 'active' AND p.inventory_quantity >= ci.quantity;
  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows <> v_items_count THEN
    RAISE EXCEPTION 'Inventory changed during checkout; review your cart' USING ERRCODE = '23514';
  END IF;

  DELETE FROM public.store_cart_items ci WHERE ci.tenant_id = v_tenant_id AND ci.cart_id = v_cart_id;

  RETURN jsonb_build_object('id', v_order.id, 'order_number', v_order.order_number,
    'status', v_order.status, 'payment_status', v_order.payment_status, 'total', v_order.total_amount);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_public_store_order(
  p_slug text, p_order_number text, p_session_token text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_order public.store_orders%ROWTYPE;
  v_hash text;
  v_items jsonb;
BEGIN
  IF p_slug IS NULL OR p_slug !~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'
     OR p_order_number IS NULL OR p_order_number !~ '^AF-[A-F0-9]{16}$'
     OR p_session_token IS NULL OR p_session_token !~ '^[A-Za-z0-9_-]{40,128}$' THEN
    RETURN NULL;
  END IF;
  v_hash := encode(public.digest(p_session_token, 'sha256'), 'hex');
  SELECT o.* INTO v_order FROM public.store_orders o
  JOIN public.tenants t ON t.id = o.tenant_id
  WHERE t.slug = p_slug AND o.order_number = p_order_number AND o.customer_session_hash = v_hash;
  IF NOT FOUND THEN RETURN NULL; END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'product_name', oi.product_name, 'sku', oi.sku, 'unit_price', oi.unit_price,
    'quantity', oi.quantity, 'line_total', oi.line_total
  ) ORDER BY oi.created_at), '[]'::jsonb) INTO v_items
  FROM public.store_order_items oi WHERE oi.tenant_id = v_order.tenant_id AND oi.order_id = v_order.id;

  RETURN jsonb_build_object(
    'id', v_order.id, 'order_number', v_order.order_number, 'currency', trim(v_order.currency),
    'subtotal', v_order.subtotal, 'total', v_order.total_amount, 'status', v_order.status,
    'payment_status', v_order.payment_status, 'created_at', v_order.created_at,
    'customer_name', v_order.customer_name, 'customer_email', v_order.customer_email,
    'customer_phone', v_order.customer_phone, 'address_line1', v_order.address_line1,
    'address_line2', v_order.address_line2, 'city', v_order.city, 'region', v_order.region,
    'postal_code', v_order.postal_code, 'country_code', trim(v_order.country_code), 'items', v_items
  );
END;
$$;
