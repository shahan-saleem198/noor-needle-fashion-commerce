import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const migration = fs.readFileSync(
  path.resolve(process.cwd(), "supabase/migrations/0007_store_orders_and_carts.sql"),
  "utf8",
);

function functionBody(name: string): string {
  const start = migration.indexOf(`CREATE OR REPLACE FUNCTION public.${name}`);
  if (start < 0) return "";
  const end = migration.indexOf("$$;", migration.indexOf("AS $$", start));
  return end < 0 ? "" : migration.slice(start, end + 3);
}

describe("commerce migration security contracts", () => {
  it("creates tenant-scoped cart and order tables with same-tenant composite references", () => {
    for (const table of ["store_carts", "store_cart_items", "store_orders", "store_order_items"]) {
      expect(migration).toContain(`CREATE TABLE public.${table}`);
      expect(migration).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
    }
    expect(migration).toContain("FOREIGN KEY (tenant_id, cart_id)");
    expect(migration).toContain("FOREIGN KEY (tenant_id, product_id)");
    expect(migration).toContain("FOREIGN KEY (tenant_id, order_id)");
  });

  it("revokes direct table privileges before granting only merchant order reads", () => {
    const revoke = migration.indexOf("REVOKE ALL ON TABLE public.store_carts");
    const grant = migration.indexOf("GRANT SELECT ON TABLE public.store_orders");
    expect(revoke).toBeGreaterThan(-1);
    expect(grant).toBeGreaterThan(revoke);
    expect(migration).toContain("FROM PUBLIC, anon, authenticated");
    expect(migration).toContain("GRANT SELECT ON TABLE public.store_orders, public.store_order_items TO authenticated");
    expect(migration).toContain("is_tenant_member(tenant_id, ARRAY['owner', 'admin', 'merchandiser', 'support'])");
  });

  it("hashes opaque cart sessions and scopes cart RPCs to the resolved active tenant", () => {
    expect(migration).toContain("public.digest(p_session_token, 'sha256')");
    expect(migration).toContain("WHERE t.slug = p_slug AND t.status = 'active'");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.get_public_store_cart(text, text) TO anon, authenticated");
    expect(migration).toContain("GRANT EXECUTE ON FUNCTION public.add_public_store_cart_item(text, text, uuid, integer) TO anon, authenticated");
  });

  it("locks active product rows and derives checkout totals from current database prices", () => {
    const body = functionBody("create_public_store_order");
    expect(body).toContain("FOR UPDATE OF p");
    expect(body).toContain("v_subtotal := v_subtotal + v_item.price * v_item.quantity");
    expect(body).toContain("SET inventory_quantity = p.inventory_quantity - ci.quantity");
    expect(body).toContain("AND p.status = 'active' AND p.inventory_quantity >= ci.quantity");
    expect(body).not.toMatch(/p_(?:total|subtotal|price|amount)/i);
  });

  it("stores order-time product snapshots and protects duplicate submissions with tenant idempotency", () => {
    expect(migration).toContain("CONSTRAINT store_orders_idempotency_key UNIQUE (tenant_id, idempotency_key)");
    expect(migration).toContain("ON CONFLICT (tenant_id, idempotency_key) DO NOTHING");
    expect(migration).toContain("Recheck idempotency after serializing requests that share this cart session");
    expect(migration).toContain("product_name, sku, unit_price, quantity, line_total");
    expect(migration).toContain("order_number text NOT NULL UNIQUE");
  });

  it("does not expose payment writes and cannot mark an order paid without provider verification fields", () => {
    expect(migration).toContain("DEFAULT 'not_configured'");
    expect(migration).toContain("payment_status <> 'paid' OR (NULLIF(trim(payment_provider), '') IS NOT NULL AND NULLIF(trim(payment_reference), '') IS NOT NULL)");
    expect(migration).toContain("REVOKE ALL ON TABLE public.store_carts, public.store_cart_items, public.store_orders, public.store_order_items");
    expect(migration).not.toContain("SET payment_status = 'paid'");
  });

  it("restricts status changes to authenticated tenant order roles and restores stock only on cancellation", () => {
    const body = functionBody("update_store_order_status");
    expect(body).toContain("auth.uid()");
    expect(body).toContain("is_tenant_member(p_tenant_id, ARRAY['owner', 'admin', 'merchandiser', 'support'])");
    expect(body).toContain("FOR UPDATE");
    expect(body).toContain("IF p_status = 'cancelled' THEN");
    expect(body).toContain("inventory_quantity = p.inventory_quantity + oi.quantity");
  });
});
