-- Product catalog foundation. Create locally and review before applying to any hosted database.
-- Public catalog reads are limited to active products/collections for active tenants.

CREATE TABLE public.products (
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
  CONSTRAINT products_compare_at_price_check
    CHECK (compare_at_price IS NULL OR compare_at_price >= price),
  CONSTRAINT products_tenant_id_id_key UNIQUE (tenant_id, id),
  CONSTRAINT products_tenant_slug_key UNIQUE (tenant_id, slug),
  CONSTRAINT products_tenant_sku_key UNIQUE (tenant_id, sku)
);

CREATE TABLE public.collections (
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

CREATE TABLE public.product_collections (
  tenant_id uuid NOT NULL,
  product_id uuid NOT NULL,
  collection_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_collections_pkey PRIMARY KEY (tenant_id, product_id, collection_id),
  CONSTRAINT product_collections_product_fkey
    FOREIGN KEY (tenant_id, product_id)
    REFERENCES public.products (tenant_id, id) ON DELETE CASCADE,
  CONSTRAINT product_collections_collection_fkey
    FOREIGN KEY (tenant_id, collection_id)
    REFERENCES public.collections (tenant_id, id) ON DELETE CASCADE
);

-- Merchant-provided public HTTPS image URLs; uploads/storage are deferred.
CREATE TABLE public.product_images (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL,
  product_id uuid NOT NULL,
  image_url text NOT NULL CHECK (image_url ~ '^https://[^[:space:]]+$'),
  alt_text text NOT NULL DEFAULT '' CHECK (char_length(alt_text) <= 500),
  sort_order integer NOT NULL DEFAULT 0 CHECK (sort_order >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT product_images_product_fkey
    FOREIGN KEY (tenant_id, product_id)
    REFERENCES public.products (tenant_id, id) ON DELETE CASCADE
 );

CREATE INDEX products_tenant_status_created_idx
  ON public.products (tenant_id, status, created_at DESC);
CREATE INDEX products_tenant_name_idx
  ON public.products (tenant_id, name);
CREATE INDEX collections_tenant_status_created_idx
  ON public.collections (tenant_id, status, created_at DESC);
CREATE INDEX product_collections_tenant_collection_idx
  ON public.product_collections (tenant_id, collection_id, product_id);
CREATE INDEX product_images_tenant_product_sort_idx
  ON public.product_images (tenant_id, product_id, sort_order, created_at);

CREATE TRIGGER products_set_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER collections_set_updated_at
  BEFORE UPDATE ON public.collections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- SECURITY DEFINER is needed because anon must not receive direct access to tenants.
CREATE OR REPLACE FUNCTION public.catalog_tenant_is_active(p_tenant_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.tenants t
    WHERE t.id = p_tenant_id
      AND t.status = 'active'
  );
$$;
REVOKE ALL ON FUNCTION public.catalog_tenant_is_active(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.catalog_tenant_is_active(uuid) TO anon, authenticated;

-- Resolve only active tenant identities; never expose the full tenants row to anon.
CREATE OR REPLACE FUNCTION public.get_public_store_by_slug(p_slug text)
RETURNS TABLE (id uuid, slug text, name text, currency char(3))
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT t.id, t.slug, t.name, t.currency
  FROM public.tenants AS t
  WHERE t.slug = p_slug
    AND t.status = 'active'
  LIMIT 1;
$$;
REVOKE ALL ON FUNCTION public.get_public_store_by_slug(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_store_by_slug(text) TO anon, authenticated;

-- Prevent a member of multiple tenants from reassigning an existing catalog row.
CREATE OR REPLACE FUNCTION public.prevent_catalog_tenant_change()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF NEW.tenant_id IS DISTINCT FROM OLD.tenant_id THEN
    RAISE EXCEPTION 'Catalog rows cannot be reassigned to another tenant'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.prevent_catalog_tenant_change() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER products_prevent_tenant_change
  BEFORE UPDATE OF tenant_id ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.prevent_catalog_tenant_change();
CREATE TRIGGER collections_prevent_tenant_change
  BEFORE UPDATE OF tenant_id ON public.collections
  FOR EACH ROW EXECUTE FUNCTION public.prevent_catalog_tenant_change();
CREATE TRIGGER product_images_prevent_tenant_change
  BEFORE UPDATE OF tenant_id ON public.product_images
  FOR EACH ROW EXECUTE FUNCTION public.prevent_catalog_tenant_change();

ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_collections ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_images ENABLE ROW LEVEL SECURITY;

-- Reset default privileges before applying the intended role matrix.
REVOKE ALL ON TABLE public.products, public.collections, public.product_collections, public.product_images
  FROM PUBLIC, anon, authenticated;

GRANT SELECT ON public.products, public.collections, public.product_collections, public.product_images TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.products, public.collections TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.product_collections TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.product_images TO authenticated;

-- Public catalog policies are deliberately separate from member policies.
CREATE POLICY products_public_active_select
  ON public.products
  FOR SELECT TO anon, authenticated
  USING (
    status = 'active'
    AND public.catalog_tenant_is_active(tenant_id)
  );
CREATE POLICY products_tenant_member_select
  ON public.products
  FOR SELECT TO authenticated
  USING (public.is_tenant_member(tenant_id));
CREATE POLICY products_tenant_catalog_insert
  ON public.products
  FOR INSERT TO authenticated
  WITH CHECK (public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser']));
CREATE POLICY products_tenant_catalog_update
  ON public.products
  FOR UPDATE TO authenticated
  USING (public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser']))
  WITH CHECK (public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser']));
CREATE POLICY products_tenant_catalog_delete
  ON public.products
  FOR DELETE TO authenticated
  USING (public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser']));

CREATE POLICY collections_public_active_select
  ON public.collections
  FOR SELECT TO anon, authenticated
  USING (
    status = 'active'
    AND public.catalog_tenant_is_active(tenant_id)
  );
CREATE POLICY collections_tenant_member_select
  ON public.collections
  FOR SELECT TO authenticated
  USING (public.is_tenant_member(tenant_id));
CREATE POLICY collections_tenant_catalog_insert
  ON public.collections
  FOR INSERT TO authenticated
  WITH CHECK (public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser']));
CREATE POLICY collections_tenant_catalog_update
  ON public.collections
  FOR UPDATE TO authenticated
  USING (public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser']))
  WITH CHECK (public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser']));
CREATE POLICY collections_tenant_catalog_delete
  ON public.collections
  FOR DELETE TO authenticated
  USING (public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser']));

CREATE POLICY product_collections_public_active_select
  ON public.product_collections
  FOR SELECT TO anon, authenticated
  USING (
    public.catalog_tenant_is_active(tenant_id)
    AND EXISTS (
      SELECT 1
      FROM public.products p
      JOIN public.collections c
        ON c.tenant_id = p.tenant_id
       AND c.id = product_collections.collection_id
      WHERE p.tenant_id = product_collections.tenant_id
        AND p.id = product_collections.product_id
        AND p.status = 'active'
        AND c.status = 'active'
    )
  );
CREATE POLICY product_collections_tenant_member_select
  ON public.product_collections
  FOR SELECT TO authenticated
  USING (public.is_tenant_member(tenant_id));
CREATE POLICY product_collections_tenant_catalog_insert
  ON public.product_collections
  FOR INSERT TO authenticated
  WITH CHECK (public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser']));
CREATE POLICY product_collections_tenant_catalog_delete
  ON public.product_collections
  FOR DELETE TO authenticated
  USING (public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser']));

CREATE POLICY product_images_public_active_select
  ON public.product_images
  FOR SELECT TO anon, authenticated
  USING (
    public.catalog_tenant_is_active(tenant_id)
    AND EXISTS (
      SELECT 1 FROM public.products AS p
      WHERE p.tenant_id = product_images.tenant_id
        AND p.id = product_images.product_id
        AND p.status = 'active'
    )
  );
CREATE POLICY product_images_tenant_member_select
  ON public.product_images
  FOR SELECT TO authenticated
  USING (public.is_tenant_member(tenant_id));
CREATE POLICY product_images_tenant_catalog_insert
  ON public.product_images
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser'])
    AND EXISTS (
      SELECT 1 FROM public.products AS p
      WHERE p.tenant_id = product_images.tenant_id
        AND p.id = product_images.product_id
    )
  );
CREATE POLICY product_images_tenant_catalog_update
  ON public.product_images
  FOR UPDATE TO authenticated
  USING (public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser']))
  WITH CHECK (
    public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser'])
    AND EXISTS (
      SELECT 1 FROM public.products AS p
      WHERE p.tenant_id = product_images.tenant_id
        AND p.id = product_images.product_id
    )
  );
CREATE POLICY product_images_tenant_catalog_delete
  ON public.product_images
  FOR DELETE TO authenticated
  USING (public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser']));
