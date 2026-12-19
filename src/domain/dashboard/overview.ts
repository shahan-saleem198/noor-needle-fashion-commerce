import type { Collection, Product } from "@/domain/catalog/types";
import type { MerchantOrderOverview } from "@/domain/commerce/types";

/**
 * Default threshold for flagging non-archived in-stock products as low inventory.
 */
export const LOW_STOCK_THRESHOLD = 5;

export interface ProductOverviewMetrics {
  total: number;
  active: number;
  draft: number;
  archived: number;
  lowStockCount: number;
  outOfStockCount: number;
  lowStockItems: Product[];
  outOfStockItems: Product[];
}

export interface CatalogOverviewData {
  products: ProductOverviewMetrics;
  totalCollections: number;
  activeCollections: number;
}

export type OverviewSectionState<T> =
  | { status: "ready"; data: T }
  | { status: "unavailable"; message: string }
  | { status: "forbidden"; message: string };

export interface VendorDashboardOverview {
  catalog: OverviewSectionState<CatalogOverviewData>;
  orders: OverviewSectionState<MerchantOrderOverview>;
  team: OverviewSectionState<{ memberCount: number }>;
}

/**
 * Computes exact product status totals and non-archived inventory alerts from
 * tenant-scoped catalog records without inventing or estimating values.
 */
export function computeCatalogOverview(
  products: readonly Product[],
  collections: readonly Collection[],
  lowStockThreshold = LOW_STOCK_THRESHOLD,
): CatalogOverviewData {
  let active = 0;
  let draft = 0;
  let archived = 0;
  const lowStockItems: Product[] = [];
  const outOfStockItems: Product[] = [];

  for (const product of products) {
    if (product.status === "active") {
      active += 1;
    } else if (product.status === "draft") {
      draft += 1;
    } else if (product.status === "archived") {
      archived += 1;
    }

    if (product.status !== "archived") {
      if (product.inventory_quantity === 0) {
        outOfStockItems.push(product);
      } else if (product.inventory_quantity > 0 && product.inventory_quantity <= lowStockThreshold) {
        lowStockItems.push(product);
      }
    }
  }

  lowStockItems.sort((a, b) => a.inventory_quantity - b.inventory_quantity || a.name.localeCompare(b.name));
  outOfStockItems.sort((a, b) => a.name.localeCompare(b.name));

  let activeCollections = 0;
  for (const collection of collections) {
    if (collection.status === "active") {
      activeCollections += 1;
    }
  }

  return {
    products: {
      total: products.length,
      active,
      draft,
      archived,
      lowStockCount: lowStockItems.length,
      outOfStockCount: outOfStockItems.length,
      lowStockItems,
      outOfStockItems,
    },
    totalCollections: collections.length,
    activeCollections,
  };
}
