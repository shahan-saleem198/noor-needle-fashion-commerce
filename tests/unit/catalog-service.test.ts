import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { CatalogService } from "@/services/catalog.service";

const product = {
  id: "11111111-1111-4111-8111-111111111111",
  tenant_id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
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

function createQueryMock(options: {
  singleData?: unknown;
  listData?: unknown[];
  error?: { code?: string; message: string } | null;
} = {}) {
  const filters: Array<[string, unknown]> = [];
  const from = vi.fn();
  let currentTable = "";
  const result = { data: options.listData ?? [], error: options.error ?? null };
  const builder: Record<string, unknown> = {};
  for (const method of ["select", "order", "insert", "update", "delete"]) {
    builder[method] = vi.fn(() => builder);
  }
  builder.eq = vi.fn((column: string, value: unknown) => {
    filters.push([column, value]);
    return builder;
  });
  builder.maybeSingle = vi.fn(async () => ({ data: options.singleData ?? null, error: options.error ?? null }));
  builder.single = vi.fn(async () => ({ data: options.singleData ?? null, error: options.error ?? null }));
  builder.then = (resolve: (value: typeof result) => unknown, reject?: (reason: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  from.mockImplementation((table: string) => {
    currentTable = table;
    return builder;
  });
  return { supabase: { from } as unknown as SupabaseClient, from, filters, get currentTable() { return currentTable; } };
}

describe("CatalogService tenant and RBAC guards", () => {
  it("pins product listing queries to the verified tenant", async () => {
    const mock = createQueryMock();
    await expect(CatalogService.listProducts(mock.supabase, product.tenant_id)).resolves.toEqual([]);
    expect(mock.currentTable).toBe("products");
    expect(mock.filters).toContainEqual(["tenant_id", product.tenant_id]);
  });

  it("filters record lookup by both tenant and product ID", async () => {
    const mock = createQueryMock({ singleData: null });
    await expect(CatalogService.getProduct(mock.supabase, "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", product.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(mock.filters).toContainEqual(["tenant_id", "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"]);
    expect(mock.filters).toContainEqual(["id", product.id]);
  });

  it("denies read-only support from creating products before any database call", async () => {
    const mock = createQueryMock();
    await expect(CatalogService.createProduct(mock.supabase, product.tenant_id, "support", {
      name: "Linen shirt", slug: "linen-shirt", description: "", price: 120,
      compare_at_price: null, sku: "LIN-01", status: "draft", inventory_quantity: 4,
    })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mock.from).not.toHaveBeenCalled();
  });

  it("requires products to be archived before permanent deletion", async () => {
    const mock = createQueryMock({ singleData: product });
    await expect(CatalogService.deleteProduct(mock.supabase, product.tenant_id, "owner", product.id)).rejects.toMatchObject({ code: "CONFLICT" });
    expect(mock.from).toHaveBeenCalledTimes(1);
    expect(mock.currentTable).toBe("products");
  });

  it("resequences remaining product images after deletion", async () => {
    const imageOne = { id: "33333333-3333-4333-8333-333333333333", product_id: product.id, tenant_id: product.tenant_id, image_url: "https://cdn.example.com/one.jpg", alt_text: "One", sort_order: 0 };
    const imageThree = { id: "55555555-5555-4555-8555-555555555555", product_id: product.id, tenant_id: product.tenant_id, image_url: "https://cdn.example.com/three.jpg", alt_text: "Three", sort_order: 2 };
    const mock = createQueryMock({ singleData: { id: "44444444-4444-4444-8444-444444444444" }, listData: [imageOne, imageThree] });

    await expect(
      CatalogService.deleteProductImage(mock.supabase, product.tenant_id, "owner", product.id, "44444444-4444-4444-8444-444444444444"),
    ).resolves.toBeUndefined();

    expect(mock.from).toHaveBeenCalledWith("product_images");
    expect(mock.filters).toContainEqual(["tenant_id", product.tenant_id]);
    expect(mock.filters).toContainEqual(["product_id", product.id]);
    expect(mock.filters).toContainEqual(["id", imageThree.id]);
  });

  it("pins collection-product operations to the verified tenant ID", async () => {
    const mock = createQueryMock();
    await CatalogService.listCollectionProductIds(mock.supabase, product.tenant_id, "22222222-2222-4222-8222-222222222222");
    expect(mock.currentTable).toBe("product_collections");
    expect(mock.filters).toContainEqual(["tenant_id", product.tenant_id]);
    expect(mock.filters).toContainEqual(["collection_id", "22222222-2222-4222-8222-222222222222"]);
  });
});
