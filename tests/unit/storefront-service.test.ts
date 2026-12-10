import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { StorefrontService } from "@/services/storefront.service";

const tenantId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const product = {
  id: "11111111-1111-4111-8111-111111111111",
  tenant_id: tenantId,
  name: "Linen shirt",
  slug: "linen-shirt",
  description: "",
  price: 120,
  compare_at_price: null,
  sku: "LIN-01",
  status: "active",
  inventory_quantity: 4,
  created_at: "2026-12-01T00:00:00.000Z",
  updated_at: "2026-12-01T00:00:00.000Z",
};

function createSupabaseMock(options: {
  rpcData?: unknown;
  rows?: Record<string, unknown[]>;
  singleRows?: Record<string, unknown>;
} = {}) {
  const fromCalls: Array<{ table: string; filters: Array<[string, unknown]> }> = [];
  const from = vi.fn((table: string) => {
    const call = { table, filters: [] as Array<[string, unknown]> };
    fromCalls.push(call);
    const builder: Record<string, any> = {};
    for (const method of ["select", "order"]) {
      builder[method] = vi.fn(() => builder);
    }
    for (const method of ["eq", "in"]) {
      builder[method] = vi.fn((column: string, value: unknown) => {
        call.filters.push([column, value]);
        return builder;
      });
    }
    builder.maybeSingle = vi.fn(async () => ({ data: options.singleRows?.[table] ?? null, error: null }));
    builder.then = (resolve: (value: { data: unknown[]; error: null }) => unknown, reject?: (reason: unknown) => unknown) =>
      Promise.resolve({ data: options.rows?.[table] ?? [], error: null }).then(resolve, reject);
    return builder;
  });
  const rpc = vi.fn(async () => ({ data: options.rpcData ?? null, error: null }));
  return {
    supabase: { from, rpc } as unknown as SupabaseClient,
    from,
    rpc,
    fromCalls,
  };
}

describe("StorefrontService public access", () => {
  it("resolves a normalized active tenant only through the narrow public RPC", async () => {
    const mock = createSupabaseMock({
      rpcData: [{ id: tenantId, slug: "atelier-label", name: "Atelier Label", currency: "USD " }],
    });
    await expect(StorefrontService.resolveStore(mock.supabase, "ATELIER-LABEL")).resolves.toEqual({
      id: tenantId,
      slug: "atelier-label",
      name: "Atelier Label",
      currency: "USD",
    });
    expect(mock.rpc).toHaveBeenCalledWith("get_public_store_by_slug", { p_slug: "atelier-label" });
    expect(mock.from).not.toHaveBeenCalled();
  });

  it("rejects invalid and reserved slugs before calling Supabase", async () => {
    const mock = createSupabaseMock();
    await expect(StorefrontService.resolveStore(mock.supabase, "bad--slug")).resolves.toBeNull();
    await expect(StorefrontService.resolveStore(mock.supabase, "dashboard")).resolves.toBeNull();
    expect(mock.rpc).not.toHaveBeenCalled();
  });

  it("pins public product listing to the resolved tenant and active status", async () => {
    const mock = createSupabaseMock({ rows: { products: [product] } });
    const result = await StorefrontService.listProducts(mock.supabase, tenantId);
    expect(result).toHaveLength(1);
    expect(result[0]?.name).toBe("Linen shirt");
    const productQuery = mock.fromCalls.find((call) => call.table === "products");
    expect(productQuery?.filters).toContainEqual(["tenant_id", tenantId]);
    expect(productQuery?.filters).toContainEqual(["status", "active"]);
    expect(mock.fromCalls.find((call) => call.table === "product_images")?.filters).toContainEqual(["tenant_id", tenantId]);
    expect(mock.fromCalls.find((call) => call.table === "product_collections")?.filters).toContainEqual(["tenant_id", tenantId]);
  });

  it("returns no product gallery records when no products are published", async () => {
    const mock = createSupabaseMock();
    await expect(StorefrontService.listProducts(mock.supabase, tenantId)).resolves.toEqual([]);
    expect(mock.from).toHaveBeenCalledTimes(1);
  });
});
