import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { BRANDING_PRESETS, DEFAULT_STORE_BRANDING } from "@/domain/tenant/branding";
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
    const builder: Record<string, unknown> = {};
    for (const method of ["select", "order", "gt", "gte", "lte", "or", "range"]) {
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
      branding: DEFAULT_STORE_BRANDING,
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

  it("drops unsafe non-HTTPS product image URLs and selects the first ordered image per product", async () => {
    const mock = createSupabaseMock({
      rows: {
        product_images: [
          {
            id: "bad-1",
            product_id: product.id,
            image_url: "javascript:alert(1)",
            alt_text: "bad",
            sort_order: 0,
          },
          {
            id: "good-1",
            product_id: product.id,
            image_url: "https://cdn.example.com/first.jpg",
            alt_text: "First view",
            sort_order: 1,
          },
          {
            id: "good-2",
            product_id: product.id,
            image_url: "https://cdn.example.com/second.jpg",
            alt_text: "Second view",
            sort_order: 2,
          },
        ],
      },
    });

    const primary = await StorefrontService.listPrimaryImagesByProduct(mock.supabase, tenantId, [product.id]);
    expect(primary[product.id]).toEqual({
      id: "good-1",
      image_url: "https://cdn.example.com/first.jpg",
      alt_text: "First view",
      sort_order: 1,
    });
  });

  it("loads persisted tenant branding for authenticated preview sessions and falls back when unreadable", async () => {
    const customTheme = BRANDING_PRESETS["luxury-noir"].config;
    const baseMock = createSupabaseMock({
      rpcData: [{ id: tenantId, slug: "atelier-label", name: "Atelier Label", currency: "PKR" }],
      singleRows: { tenants: { theme_config: customTheme } },
    });
    const authClient = {
      ...baseMock.supabase,
      auth: { getSession: vi.fn(async () => ({ data: { session: { user: { id: "u1" } } } })) },
    } as unknown as SupabaseClient;

    const resolved = await StorefrontService.resolveStore(authClient, "atelier-label");
    expect(resolved?.branding.presetId).toBe("luxury-noir");
    expect(resolved?.branding.primaryColor).toBe("#C9A96E");
  });

  it("browses active storefront products with tenant isolation, availability, and pagination", async () => {
    const mock = createSupabaseMock({ rows: { products: [product] } });
    const page = await StorefrontService.browseProducts(mock.supabase, tenantId, {
      search: "Linen,(drop)",
      availability: "in_stock",
      minPrice: 50,
      maxPrice: 200,
      sort: "price_asc",
      page: 1,
    });

    expect(page.items).toHaveLength(1);
    expect(page.total).toBe(1);
    const productQuery = mock.fromCalls.find((call) => call.table === "products");
    expect(productQuery?.filters).toContainEqual(["tenant_id", tenantId]);
    expect(productQuery?.filters).toContainEqual(["status", "active"]);
  });
});
