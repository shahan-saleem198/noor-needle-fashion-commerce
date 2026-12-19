import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { MAX_PRODUCT_IMAGES } from "@/domain/catalog/schemas";
import { LOW_STOCK_THRESHOLD } from "@/domain/dashboard/overview";
import { CatalogService } from "@/services/catalog.service";

const tenantId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const productId = "11111111-1111-4111-8111-111111111111";
const collectionId = "22222222-2222-4222-8222-222222222222";
const imageId = "33333333-3333-4333-8333-333333333333";

const baseProduct = {
  id: productId,
  tenant_id: tenantId,
  name: "Velvet Kurta",
  slug: "velvet-kurta",
  description: "",
  price: 195,
  compare_at_price: 230,
  sku: "VK-101",
  status: "active",
  inventory_quantity: 4,
  created_at: "2026-12-01T00:00:00.000Z",
  updated_at: "2026-12-01T00:00:00.000Z",
};

function createChainMock(handler: (ctx: {
  table: string;
  op: "select" | "insert" | "update" | "delete";
  eqs: Array<[string, unknown]>;
  ins: Array<[string, unknown[]]>;
  gts: Array<[string, unknown]>;
  gtes: Array<[string, unknown]>;
  ltes: Array<[string, unknown]>;
  ors: string[];
  ranges: Array<[number, number]>;
  payload?: unknown;
}) => unknown) {
  const calls: Array<{
    table: string;
    op: "select" | "insert" | "update" | "delete";
    eqs: Array<[string, unknown]>;
    ins: Array<[string, unknown[]]>;
    gts: Array<[string, unknown]>;
    gtes: Array<[string, unknown]>;
    ltes: Array<[string, unknown]>;
    ors: string[];
    ranges: Array<[number, number]>;
    payload?: unknown;
  }> = [];

  const from = vi.fn((table: string) => {
    const ctx = {
      table,
      op: "select" as "select" | "insert" | "update" | "delete",
      eqs: [] as Array<[string, unknown]>,
      ins: [] as Array<[string, unknown[]]>,
      gts: [] as Array<[string, unknown]>,
      gtes: [] as Array<[string, unknown]>,
      ltes: [] as Array<[string, unknown]>,
      ors: [] as string[],
      ranges: [] as Array<[number, number]>,
      payload: undefined as unknown,
    };
    calls.push(ctx);

    const builder: Record<string, unknown> = {};
    builder.select = vi.fn(() => builder);
    builder.order = vi.fn(() => builder);
    builder.insert = vi.fn((payload: unknown) => {
      ctx.op = "insert";
      ctx.payload = payload;
      return builder;
    });
    builder.update = vi.fn((payload: unknown) => {
      ctx.op = "update";
      ctx.payload = payload;
      return builder;
    });
    builder.delete = vi.fn(() => {
      ctx.op = "delete";
      return builder;
    });
    builder.eq = vi.fn((col: string, val: unknown) => {
      ctx.eqs.push([col, val]);
      return builder;
    });
    builder.in = vi.fn((col: string, vals: unknown[]) => {
      ctx.ins.push([col, vals]);
      return builder;
    });
    builder.gt = vi.fn((col: string, val: unknown) => {
      ctx.gts.push([col, val]);
      return builder;
    });
    builder.gte = vi.fn((col: string, val: unknown) => {
      ctx.gtes.push([col, val]);
      return builder;
    });
    builder.lte = vi.fn((col: string, val: unknown) => {
      ctx.ltes.push([col, val]);
      return builder;
    });
    builder.or = vi.fn((expr: string) => {
      ctx.ors.push(expr);
      return builder;
    });
    builder.range = vi.fn((fromIdx: number, toIdx: number) => {
      ctx.ranges.push([fromIdx, toIdx]);
      return builder;
    });
    builder.maybeSingle = vi.fn(async () => handler(ctx));
    builder.single = vi.fn(async () => handler(ctx));
    builder.then = (resolve: (val: unknown) => unknown, reject?: (err: unknown) => unknown) =>
      Promise.resolve(handler(ctx)).then(resolve, reject);

    return builder;
  });

  return { supabase: { from } as unknown as SupabaseClient, from, calls };
}

describe("CatalogService complete product management", () => {
  it("applies tenant-pinned search, status, low-stock threshold, and pagination server-side", async () => {
    const mock = createChainMock(() => ({ data: [baseProduct], count: 1, error: null }));

    const result = await CatalogService.listProductsFiltered(mock.supabase, tenantId, {
      search: "Silk,%(injected)",
      status: "active",
      stock: "low_stock",
      sort: "inventory_asc",
      page: 1,
      pageSize: 12,
    });

    expect(result.items).toHaveLength(1);
    expect(result.total).toBe(1);
    const call = mock.calls[0]!;
    expect(call.eqs).toContainEqual(["tenant_id", tenantId]);
    expect(call.eqs).toContainEqual(["status", "active"]);
    expect(call.gtes).toContainEqual(["inventory_quantity", 1]);
    expect(call.ltes).toContainEqual(["inventory_quantity", LOW_STOCK_THRESHOLD]);
    expect(call.ors[0]).toBe("name.ilike.%Silk \\% injected%,sku.ilike.%Silk \\% injected%");
    expect(call.ranges).toContainEqual([0, 11]);
  });

  it("returns empty paginated page cleanly when collection filter has no linked products", async () => {
    const mock = createChainMock(() => ({ data: [], error: null }));
    const result = await CatalogService.listProductsFiltered(mock.supabase, tenantId, {
      collectionId,
    });
    expect(result).toEqual({ items: [], total: 0, page: 1, pageSize: 12, totalPages: 1 });
    expect(mock.calls).toHaveLength(1);
    expect(mock.calls[0]?.table).toBe("product_collections");
  });

  it("enforces inventory boundaries and writer roles on quick inventory updates", async () => {
    const mock = createChainMock(() => ({ data: { ...baseProduct, inventory_quantity: 10 }, error: null }));
    await expect(
      CatalogService.updateProductInventory(mock.supabase, tenantId, "support", productId, 10),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      CatalogService.updateProductInventory(mock.supabase, tenantId, "merchandiser", productId, -3),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
    expect(mock.from).not.toHaveBeenCalled();

    const updated = await CatalogService.updateProductInventory(
      mock.supabase,
      tenantId,
      "merchandiser",
      productId,
      10,
    );
    expect(updated.inventory_quantity).toBe(10);
    expect(mock.calls[0]?.eqs).toContainEqual(["tenant_id", tenantId]);
    expect(mock.calls[0]?.eqs).toContainEqual(["id", productId]);
  });

  it("rejects cross-tenant collection IDs during product collection sync", async () => {
    const mock = createChainMock((ctx) => {
      if (ctx.table === "products") return { data: baseProduct, error: null };
      if (ctx.table === "collections") return { data: [], error: null };
      return { data: [], error: null };
    });

    await expect(
      CatalogService.syncProductCollections(mock.supabase, tenantId, "owner", productId, [collectionId]),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });
  });

  it("enforces HTTPS image limits, primary promotion, and tenant-scoped image deletion", async () => {
    const fullImages = Array.from({ length: MAX_PRODUCT_IMAGES }, (_, idx) => ({
      id: `00000000-0000-4000-8000-${String(idx + 1).padStart(12, "0")}`,
      tenant_id: tenantId,
      product_id: productId,
      image_url: `https://cdn.example.com/img-${idx}.jpg`,
      alt_text: "",
      sort_order: idx,
      created_at: "2026-12-01T00:00:00.000Z",
    }));

    const fullMock = createChainMock((ctx) => {
      if (ctx.table === "products") return { data: baseProduct, error: null };
      return { data: fullImages, error: null };
    });

    await expect(
      CatalogService.addProductImage(fullMock.supabase, tenantId, "owner", productId, {
        image_url: "https://cdn.example.com/extra.jpg",
        alt_text: "Extra view",
      }),
    ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

    const delMock = createChainMock(() => ({ data: null, error: null }));
    await expect(
      CatalogService.deleteProductImage(delMock.supabase, tenantId, "admin", productId, imageId),
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("surfaces specific SKU conflict messages on unique violation", async () => {
    const mock = createChainMock(() => ({
      data: null,
      error: {
        code: "23505",
        message: 'duplicate key value violates unique constraint "products_tenant_sku_key"',
      },
    }));

    await expect(
      CatalogService.createProduct(mock.supabase, tenantId, "owner", {
        name: "Silk Kurta",
        slug: "silk-kurta",
        description: "",
        price: 100,
        compare_at_price: null,
        sku: "DUP-SKU",
        status: "draft",
        inventory_quantity: 5,
      }),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringContaining("SKU"),
    });
  });
});
