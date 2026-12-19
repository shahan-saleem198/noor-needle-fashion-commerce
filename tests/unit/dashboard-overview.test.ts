import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import type { Collection, Product } from "@/domain/catalog/types";
import { computeCatalogOverview, LOW_STOCK_THRESHOLD } from "@/domain/dashboard/overview";
import { CatalogService } from "@/services/catalog.service";
import { CommerceService } from "@/services/commerce.service";
import { DashboardOverviewService } from "@/services/dashboard-overview.service";
import { TenantService } from "@/services/tenant.service";

const tenantId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function makeProduct(overrides: Partial<Product>): Product {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    tenant_id: tenantId,
    name: "Silk Kurta",
    slug: "silk-kurta",
    description: "",
    price: 240,
    compare_at_price: null,
    sku: "SK-001",
    status: "active",
    inventory_quantity: 12,
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

function makeCollection(overrides: Partial<Collection>): Collection {
  return {
    id: "22222222-2222-4222-8222-222222222222",
    tenant_id: tenantId,
    name: "Winter Edit",
    slug: "winter-edit",
    description: "",
    status: "active",
    created_at: "2026-12-01T00:00:00.000Z",
    updated_at: "2026-12-01T00:00:00.000Z",
    ...overrides,
  };
}

describe("computeCatalogOverview", () => {
  it("computes real status counts and excludes archived items from stock alerts", () => {
    const products: Product[] = [
      makeProduct({ id: "p1", name: "Velvet Shawl", status: "active", inventory_quantity: 0 }),
      makeProduct({ id: "p2", name: "Organza Dupatta", status: "active", inventory_quantity: 2 }),
      makeProduct({ id: "p3", name: "Linen Tunic", status: "draft", inventory_quantity: LOW_STOCK_THRESHOLD }),
      makeProduct({ id: "p4", name: "Raw Silk Trouser", status: "active", inventory_quantity: LOW_STOCK_THRESHOLD + 1 }),
      makeProduct({ id: "p5", name: "Discontinued Gown", status: "archived", inventory_quantity: 0 }),
      makeProduct({ id: "p6", name: "Archive Jacket", status: "archived", inventory_quantity: 1 }),
    ];
    const collections: Collection[] = [
      makeCollection({ id: "c1", status: "active" }),
      makeCollection({ id: "c2", status: "draft" }),
    ];

    const result = computeCatalogOverview(products, collections);

    expect(result.products.total).toBe(6);
    expect(result.products.active).toBe(3);
    expect(result.products.draft).toBe(1);
    expect(result.products.archived).toBe(2);
    expect(result.products.outOfStockCount).toBe(1);
    expect(result.products.outOfStockItems.map((item) => item.id)).toEqual(["p1"]);
    expect(result.products.lowStockCount).toBe(2);
    expect(result.products.lowStockItems.map((item) => item.id)).toEqual(["p2", "p3"]);
    expect(result.totalCollections).toBe(2);
    expect(result.activeCollections).toBe(1);
  });

  it("returns zero counts with empty item arrays when catalog has no records", () => {
    const result = computeCatalogOverview([], []);
    expect(result).toEqual({
      products: {
        total: 0,
        active: 0,
        draft: 0,
        archived: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
        lowStockItems: [],
        outOfStockItems: [],
      },
      totalCollections: 0,
      activeCollections: 0,
    });
  });
});

describe("DashboardOverviewService.getOverview", () => {
  it("rejects non-UUID tenant IDs before querying any service", async () => {
    const supabase = {} as SupabaseClient;
    await expect(DashboardOverviewService.getOverview(supabase, "not-a-uuid", "owner")).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
    });
  });

  it("aggregates catalog, orders, and team scoped strictly to the verified tenant", async () => {
    const productsSpy = vi.spyOn(CatalogService, "listProducts").mockResolvedValueOnce([
      makeProduct({ status: "active", inventory_quantity: 3 }),
    ]);
    const collectionsSpy = vi.spyOn(CatalogService, "listCollections").mockResolvedValueOnce([
      makeCollection({ status: "active" }),
    ]);
    const ordersSpy = vi.spyOn(CommerceService, "getMerchantOrderOverview").mockResolvedValueOnce({
      total: 4,
      pending: 1,
      processing: 2,
      completed: 1,
      cancelled: 0,
      recentOrders: [],
    });
    const teamSpy = vi.spyOn(TenantService, "listMembers").mockResolvedValueOnce([]);

    const supabase = {} as SupabaseClient;
    const overview = await DashboardOverviewService.getOverview(supabase, tenantId, "owner");

    expect(productsSpy).toHaveBeenCalledWith(supabase, tenantId);
    expect(collectionsSpy).toHaveBeenCalledWith(supabase, tenantId);
    expect(ordersSpy).toHaveBeenCalledWith(supabase, tenantId);
    expect(teamSpy).toHaveBeenCalledWith(supabase, tenantId);

    expect(overview.catalog.status).toBe("ready");
    expect(overview.orders).toEqual({
      status: "ready",
      data: { total: 4, pending: 1, processing: 2, completed: 1, cancelled: 0, recentOrders: [] },
    });
    expect(overview.team).toEqual({ status: "ready", data: { memberCount: 0 } });

    vi.restoreAllMocks();
  });

  it("marks unavailable modules honestly instead of fabricating zeros when a query fails", async () => {
    vi.spyOn(CatalogService, "listProducts").mockResolvedValueOnce([]);
    vi.spyOn(CatalogService, "listCollections").mockResolvedValueOnce([]);
    vi.spyOn(CommerceService, "getMerchantOrderOverview").mockRejectedValueOnce(new Error("relation store_orders missing"));
    vi.spyOn(TenantService, "listMembers").mockResolvedValueOnce([]);

    const overview = await DashboardOverviewService.getOverview({} as SupabaseClient, tenantId, "merchandiser");

    expect(overview.catalog.status).toBe("ready");
    expect(overview.orders.status).toBe("unavailable");
    expect(overview.team.status).toBe("ready");

    vi.restoreAllMocks();
  });
});
