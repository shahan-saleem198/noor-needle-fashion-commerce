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
