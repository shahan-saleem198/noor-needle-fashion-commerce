import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migration = fs.readFileSync(
  path.resolve(process.cwd(), "supabase/migrations/0006_product_catalog.sql"),
  "utf8",
);

describe("Product catalog migration security contracts", () => {
  it("creates the three tenant-scoped catalog tables with composite same-tenant foreign keys", () => {
    expect(migration).toContain("CREATE TABLE public.products");
    expect(migration).toContain("CREATE TABLE public.collections");
    expect(migration).toContain("CREATE TABLE public.product_collections");
    expect(migration).toContain("UNIQUE (tenant_id, id)");
    expect(migration).toContain("FOREIGN KEY (tenant_id, product_id)");
    expect(migration).toContain("FOREIGN KEY (tenant_id, collection_id)");
  });

  it("adds product images with a same-tenant product reference", () => {
    expect(migration).toContain("CREATE TABLE public.product_images");
    expect(migration).toContain("FOREIGN KEY (tenant_id, product_id)");
    expect(migration).toContain("image_url text NOT NULL CHECK (image_url ~ '^https://");
    expect(migration).toContain("product_images_public_active_select");
  });

  it("enables RLS for every catalog table and restricts writes to catalog roles", () => {
    for (const table of ["products", "collections", "product_collections", "product_images"]) {
      expect(migration).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
    }
    expect(migration).toContain("ARRAY['owner', 'admin', 'merchandiser']");
    expect(migration).toContain("is_tenant_member(tenant_id)");
  });

  it("revokes inherited table privileges before granting the anon/authenticated role matrix", () => {
    const revokePosition = migration.indexOf("REVOKE ALL ON TABLE public.products");
    const firstGrantPosition = migration.indexOf("GRANT SELECT ON public.products");
    expect(revokePosition).toBeGreaterThan(-1);
    expect(firstGrantPosition).toBeGreaterThan(revokePosition);
    expect(migration).toContain("FROM PUBLIC, anon, authenticated");
    expect(migration).toContain("GRANT SELECT ON public.products, public.collections, public.product_collections, public.product_images TO anon");
    expect(migration).toContain("GRANT SELECT, INSERT, DELETE ON public.product_collections TO authenticated");
  });

  it("limits public reads to active records in active tenants", () => {
    expect(migration).toContain("products_public_active_select");
    expect(migration).toContain("collections_public_active_select");
    expect(migration).toContain("status = 'active'");
    expect(migration).toContain("catalog_tenant_is_active(tenant_id)");
    expect(migration).toContain("product_collections_public_active_select");
  });

  it("pins tenant ownership on existing product and collection rows", () => {
    expect(migration).toContain("prevent_catalog_tenant_change");
    expect(migration).toContain("NEW.tenant_id IS DISTINCT FROM OLD.tenant_id");
    expect(migration).toContain("USING (public.is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser']))");
  });

  it("resolves only the reduced identity of an active store for public storefronts", () => {
    expect(migration).toContain("CREATE OR REPLACE FUNCTION public.get_public_store_by_slug(p_slug text)");
    expect(migration).toContain("AND t.status = 'active'");
    expect(migration).toContain("REVOKE ALL ON FUNCTION public.get_public_store_by_slug(text) FROM PUBLIC, anon, authenticated");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.get_public_store_by_slug(text) TO anon, authenticated");
  });
});
