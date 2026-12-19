export const CATALOG_STATUSES = ["draft", "active", "archived"] as const;
export type CatalogStatus = (typeof CATALOG_STATUSES)[number];

export interface Product {
  id: string;
  tenant_id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  compare_at_price: number | null;
  sku: string;
  status: CatalogStatus;
  inventory_quantity: number;
  created_at: string;
  updated_at: string;
}

export interface Collection {
  id: string;
  tenant_id: string;
  name: string;
  slug: string;
  description: string;
  status: CatalogStatus;
  created_at: string;
  updated_at: string;
}

export interface ProductCollection {
  tenant_id: string;
  product_id: string;
  collection_id: string;
  created_at: string;
}

export interface CollectionWithProducts extends Collection {
  product_ids: string[];
}

export const PRODUCT_STOCK_FILTERS = ["all", "in_stock", "low_stock", "out_of_stock"] as const;
export type ProductStockFilter = (typeof PRODUCT_STOCK_FILTERS)[number];

export const PRODUCT_SORT_OPTIONS = ["newest", "oldest", "name_asc", "inventory_asc", "inventory_desc"] as const;
export type ProductSortOption = (typeof PRODUCT_SORT_OPTIONS)[number];

export interface ProductImage {
  id: string;
  tenant_id: string;
  product_id: string;
  image_url: string;
  alt_text: string;
  sort_order: number;
  created_at: string;
}

export interface ProductImageInput {
  image_url: string;
  alt_text: string;
  sort_order?: number;
}

export interface ProductListQuery {
  search: string;
  status: CatalogStatus | "all";
  stock: ProductStockFilter;
  collectionId: string;
  sort: ProductSortOption;
  page: number;
  pageSize: number;
}

export interface PaginatedProductsResult {
  items: Product[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ProductInput {
  name: string;
  slug: string;
  description: string;
  price: number;
  compare_at_price: number | null;
  sku: string;
  status: CatalogStatus;
  inventory_quantity: number;
}

export interface CollectionInput {
  name: string;
  slug: string;
  description: string;
  status: CatalogStatus;
}

export interface CatalogActionState {
  error?: string;
  message?: string;
}
