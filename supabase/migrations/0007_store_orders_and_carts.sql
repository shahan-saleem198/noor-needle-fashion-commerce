-- Phase 3 commerce foundation. Local migration only; do not apply to hosted Supabase without approval.
-- Cart rows are accessible only through bearer-token-checked RPCs. Orders are created atomically.

CREATE TABLE public.store_carts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE,
  session_token_hash text NOT NULL CHECK (session_token_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT store_carts_tenant_id_id_key UNIQUE (tenant_id, id),
  CONSTRAINT store_carts_tenant_session_key UNIQUE (tenant_id, session_token_hash)
);

CREATE TABLE public.store_cart_items (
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

CREATE TABLE public.store_orders (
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

CREATE TABLE public.store_order_items (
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

CREATE INDEX store_cart_items_tenant_cart_idx ON public.store_cart_items (tenant_id, cart_id);
CREATE INDEX store_orders_tenant_created_idx ON public.store_orders (tenant_id, created_at DESC);
CREATE INDEX store_orders_tenant_status_created_idx ON public.store_orders (tenant_id, status, created_at DESC);
CREATE INDEX store_order_items_tenant_order_idx ON public.store_order_items (tenant_id, order_id);

CREATE TRIGGER store_carts_set_updated_at BEFORE UPDATE ON public.store_carts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER store_cart_items_set_updated_at BEFORE UPDATE ON public.store_cart_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER store_orders_set_updated_at BEFORE UPDATE ON public.store_orders
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.store_carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.store_order_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.store_carts, public.store_cart_items, public.store_orders, public.store_order_items
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.store_orders, public.store_order_items TO authenticated;

-- Guest carts are not directly queryable. The opaque random session token is stored only as a hash.
-- No direct policies are created for carts; only narrowly scoped SECURITY DEFINER RPCs can access them.
CREATE POLICY store_orders_tenant_reader_select
  ON public.store_orders FOR SELECT TO authenticated
  USING (public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser', 'support']));
CREATE POLICY store_order_items_tenant_reader_select
  ON public.store_order_items FOR SELECT TO authenticated
  USING (
    public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser', 'support'])
    AND EXISTS (
      SELECT 1 FROM public.store_orders o
      WHERE o.tenant_id = store_order_items.tenant_id
        AND o.id = store_order_items.order_id
    )
  );

-- Private helper. It is intentionally not executable by API roles.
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

  SELECT t.id INTO v_tenant_id
  FROM public.tenants t
  WHERE t.slug = p_slug AND t.status = 'active';
  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'Store unavailable' USING ERRCODE = 'P0002';
  END IF;

  v_hash := encode(public.digest(p_session_token, 'sha256'), 'hex');
  IF p_create THEN
    INSERT INTO public.store_carts (tenant_id, session_token_hash)
    VALUES (v_tenant_id, v_hash)
    ON CONFLICT (tenant_id, session_token_hash) DO NOTHING;
  END IF;

  SELECT c.id INTO v_cart_id
  FROM public.store_carts c
  WHERE c.tenant_id = v_tenant_id AND c.session_token_hash = v_hash;

  IF v_cart_id IS NOT NULL THEN
    RETURN QUERY SELECT v_tenant_id, v_cart_id, v_hash;
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public._get_or_create_store_cart(text, text, boolean) FROM PUBLIC, anon, authenticated;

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
      'product_id', p.id,
      'product_slug', p.slug,
      'name', p.name,
      'sku', p.sku,
      'unit_price', p.price,
      'quantity', ci.quantity,
      'line_total', p.price * ci.quantity,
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
REVOKE ALL ON FUNCTION public.get_public_store_cart(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_store_cart(text, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.set_public_store_cart_item(
  p_slug text,
  p_session_token text,
  p_product_id uuid,
  p_quantity integer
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
  IF v_cart_id IS NULL THEN
    RAISE EXCEPTION 'Store unavailable' USING ERRCODE = 'P0002';
  END IF;

  SELECT p.status, p.inventory_quantity INTO v_product_status, v_inventory
  FROM public.products p
  WHERE p.tenant_id = v_tenant_id AND p.id = p_product_id
  FOR UPDATE;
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
REVOKE ALL ON FUNCTION public.set_public_store_cart_item(text, text, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_public_store_cart_item(text, text, uuid, integer) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.remove_public_store_cart_item(
  p_slug text,
  p_session_token text,
  p_product_id uuid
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
REVOKE ALL ON FUNCTION public.remove_public_store_cart_item(text, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.remove_public_store_cart_item(text, text, uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_public_store_order(
  p_slug text,
  p_session_token text,
  p_idempotency_key uuid,
  p_customer_name text,
  p_customer_phone text,
  p_customer_email text,
  p_address_line1 text,
  p_address_line2 text,
  p_city text,
  p_region text,
  p_postal_code text,
  p_country_code text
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
  IF p_slug IS NULL OR p_slug !~ '^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$'
     OR p_session_token IS NULL OR p_session_token !~ '^[A-Za-z0-9_-]{40,128}$'
     OR p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Invalid checkout session' USING ERRCODE = '22023';
  END IF;

  IF char_length(trim(COALESCE(p_customer_name, ''))) NOT BETWEEN 1 AND 160
     OR char_length(trim(COALESCE(p_customer_phone, ''))) NOT BETWEEN 7 AND 30
     OR trim(COALESCE(p_customer_phone, '')) !~ '^[+0-9() .-]{7,30}$'
     OR char_length(trim(COALESCE(p_customer_email, ''))) NOT BETWEEN 3 AND 254
     OR trim(COALESCE(p_customer_email, '')) !~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
     OR char_length(trim(COALESCE(p_address_line1, ''))) NOT BETWEEN 1 AND 200
     OR char_length(COALESCE(p_address_line2, '')) > 200
     OR char_length(trim(COALESCE(p_city, ''))) NOT BETWEEN 1 AND 100
     OR char_length(COALESCE(p_region, '')) > 100
     OR char_length(COALESCE(p_postal_code, '')) > 32
     OR upper(trim(COALESCE(p_country_code, ''))) !~ '^[A-Z]{2}$' THEN
    RAISE EXCEPTION 'Enter valid customer and delivery details' USING ERRCODE = '22023';
  END IF;

  SELECT t.id, t.currency INTO v_tenant_id, v_currency
  FROM public.tenants t
  WHERE t.slug = p_slug AND t.status = 'active';
  IF v_tenant_id IS NULL THEN
    RAISE EXCEPTION 'Store unavailable' USING ERRCODE = 'P0002';
  END IF;
  v_hash := encode(public.digest(p_session_token, 'sha256'), 'hex');

  SELECT o.* INTO v_existing FROM public.store_orders o
  WHERE o.tenant_id = v_tenant_id AND o.idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.customer_session_hash <> v_hash THEN
      RAISE EXCEPTION 'Order submission could not be verified' USING ERRCODE = '42501';
    END IF;
    RETURN jsonb_build_object('id', v_existing.id, 'order_number', v_existing.order_number,
      'status', v_existing.status, 'payment_status', v_existing.payment_status, 'total', v_existing.total_amount);
  END IF;

  SELECT c.id INTO v_cart_id FROM public.store_carts c
  WHERE c.tenant_id = v_tenant_id AND c.session_token_hash = v_hash
  FOR UPDATE;
  IF v_cart_id IS NULL THEN
    RAISE EXCEPTION 'Your cart is empty' USING ERRCODE = 'P0002';
  END IF;

  -- Recheck idempotency after serializing requests that share this cart session.
  SELECT o.* INTO v_existing FROM public.store_orders o
  WHERE o.tenant_id = v_tenant_id AND o.idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF v_existing.customer_session_hash <> v_hash THEN
      RAISE EXCEPTION 'Order submission could not be verified' USING ERRCODE = '42501';
    END IF;
    RETURN jsonb_build_object('id', v_existing.id, 'order_number', v_existing.order_number,
      'status', v_existing.status, 'payment_status', v_existing.payment_status, 'total', v_existing.total_amount);
  END IF;

  -- Lock every referenced product in stable ID order before calculating prices or stock.
  FOR v_item IN
    SELECT p.id, p.name, p.sku, p.price, p.inventory_quantity, p.status, ci.quantity
    FROM public.store_cart_items ci
    JOIN public.products p ON p.tenant_id = ci.tenant_id AND p.id = ci.product_id
    WHERE ci.tenant_id = v_tenant_id AND ci.cart_id = v_cart_id
    ORDER BY p.id
    FOR UPDATE OF p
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
  IF v_subtotal > 999999999999.99 THEN
    RAISE EXCEPTION 'Order total exceeds the supported amount' USING ERRCODE = '22003';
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
  ) ON CONFLICT (tenant_id, idempotency_key) DO NOTHING
  RETURNING * INTO v_order;

  IF NOT FOUND THEN
    SELECT o.* INTO v_existing FROM public.store_orders o
    WHERE o.tenant_id = v_tenant_id AND o.idempotency_key = p_idempotency_key;
    IF NOT FOUND OR v_existing.customer_session_hash <> v_hash THEN
      RAISE EXCEPTION 'Order submission could not be verified' USING ERRCODE = '42501';
    END IF;
    RETURN jsonb_build_object('id', v_existing.id, 'order_number', v_existing.order_number,
      'status', v_existing.status, 'payment_status', v_existing.payment_status, 'total', v_existing.total_amount);
  END IF;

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

  DELETE FROM public.store_cart_items ci
  WHERE ci.tenant_id = v_tenant_id AND ci.cart_id = v_cart_id;

  RETURN jsonb_build_object('id', v_order.id, 'order_number', v_order.order_number,
    'status', v_order.status, 'payment_status', v_order.payment_status, 'total', v_order.total_amount);
END;
$$;
REVOKE ALL ON FUNCTION public.create_public_store_order(text, text, uuid, text, text, text, text, text, text, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_public_store_order(text, text, uuid, text, text, text, text, text, text, text, text, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_public_store_order(
  p_slug text,
  p_order_number text,
  p_session_token text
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

  SELECT o.* INTO v_order
  FROM public.store_orders o
  JOIN public.tenants t ON t.id = o.tenant_id
  WHERE t.slug = p_slug AND o.order_number = p_order_number
    AND o.customer_session_hash = v_hash;
  IF NOT FOUND THEN RETURN NULL; END IF;

  SELECT COALESCE(jsonb_agg(jsonb_build_object(
    'product_name', oi.product_name, 'sku', oi.sku, 'unit_price', oi.unit_price,
    'quantity', oi.quantity, 'line_total', oi.line_total
  ) ORDER BY oi.created_at), '[]'::jsonb)
  INTO v_items
  FROM public.store_order_items oi
  WHERE oi.tenant_id = v_order.tenant_id AND oi.order_id = v_order.id;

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
REVOKE ALL ON FUNCTION public.get_public_store_order(text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_store_order(text, text, text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.update_store_order_status(
  p_tenant_id uuid,
  p_order_id uuid,
  p_status text
)
RETURNS public.store_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_user_id uuid;
  v_order public.store_orders%ROWTYPE;
  v_allowed boolean := false;
BEGIN
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  IF p_tenant_id IS NULL OR p_order_id IS NULL OR p_status IS NULL
     OR p_status NOT IN ('confirmed', 'processing', 'shipped', 'delivered', 'cancelled') THEN
    RAISE EXCEPTION 'Invalid order status change' USING ERRCODE = '22023';
  END IF;
  IF NOT public.is_tenant_member(p_tenant_id, ARRAY['owner', 'admin', 'merchandiser', 'support']) THEN
    RAISE EXCEPTION 'Forbidden: insufficient order permissions' USING ERRCODE = '42501';
  END IF;

  SELECT o.* INTO v_order FROM public.store_orders o
  WHERE o.tenant_id = p_tenant_id AND o.id = p_order_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found in this workspace' USING ERRCODE = 'P0002';
  END IF;

  v_allowed := CASE v_order.status
    WHEN 'awaiting_payment' THEN p_status IN ('confirmed', 'cancelled')
    WHEN 'confirmed' THEN p_status IN ('processing', 'cancelled')
    WHEN 'processing' THEN p_status IN ('shipped', 'cancelled')
    WHEN 'shipped' THEN p_status = 'delivered'
    ELSE false
  END;
  IF NOT v_allowed THEN
    RAISE EXCEPTION 'This order status transition is not allowed' USING ERRCODE = '23514';
  END IF;

  IF p_status = 'cancelled' THEN
    IF EXISTS (
      SELECT 1 FROM public.store_order_items oi
      JOIN public.products p ON p.tenant_id = oi.tenant_id AND p.id = oi.product_id
      WHERE oi.tenant_id = p_tenant_id AND oi.order_id = p_order_id
        AND p.inventory_quantity > 2147483647 - oi.quantity
    ) THEN
      RAISE EXCEPTION 'Inventory cannot be restored without exceeding its limit' USING ERRCODE = '22003';
    END IF;
    UPDATE public.products p
    SET inventory_quantity = p.inventory_quantity + oi.quantity
    FROM public.store_order_items oi
    WHERE oi.tenant_id = p_tenant_id AND oi.order_id = p_order_id
      AND p.tenant_id = oi.tenant_id AND p.id = oi.product_id;
  END IF;

  UPDATE public.store_orders o SET status = p_status
  WHERE o.tenant_id = p_tenant_id AND o.id = p_order_id
  RETURNING * INTO v_order;
  RETURN v_order;
END;
$$;
REVOKE ALL ON FUNCTION public.update_store_order_status(uuid, uuid, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_store_order_status(uuid, uuid, text) TO authenticated;


-- Add-to-bag increments an existing line while the product row lock prevents races.
CREATE OR REPLACE FUNCTION public.add_public_store_cart_item(
  p_slug text,
  p_session_token text,
  p_product_id uuid,
  p_quantity integer DEFAULT 1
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
  IF v_cart_id IS NULL THEN
    RAISE EXCEPTION 'Store unavailable' USING ERRCODE = 'P0002';
  END IF;

  SELECT p.status, p.inventory_quantity INTO v_product_status, v_inventory
  FROM public.products p
  WHERE p.tenant_id = v_tenant_id AND p.id = p_product_id
  FOR UPDATE;
  IF NOT FOUND OR v_product_status <> 'active' THEN
    RAISE EXCEPTION 'This product is no longer available' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.store_cart_items (tenant_id, cart_id, product_id, quantity)
  VALUES (v_tenant_id, v_cart_id, p_product_id, p_quantity)
  ON CONFLICT (tenant_id, cart_id, product_id)
  DO UPDATE SET quantity = public.store_cart_items.quantity + EXCLUDED.quantity, updated_at = now()
  WHERE public.store_cart_items.quantity + EXCLUDED.quantity <= LEAST(99, v_inventory)
  RETURNING quantity INTO v_result_quantity;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'The requested quantity is not available' USING ERRCODE = '23514';
  END IF;
  IF v_result_quantity > v_inventory THEN
    DELETE FROM public.store_cart_items ci
    WHERE ci.tenant_id = v_tenant_id AND ci.cart_id = v_cart_id AND ci.product_id = p_product_id;
    RAISE EXCEPTION 'The requested quantity is not available' USING ERRCODE = '23514';
  END IF;

  RETURN public.get_public_store_cart(p_slug, p_session_token);
END;
$$;
REVOKE ALL ON FUNCTION public.add_public_store_cart_item(text, text, uuid, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.add_public_store_cart_item(text, text, uuid, integer) TO anon, authenticated;
