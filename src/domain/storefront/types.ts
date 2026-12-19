import type { Collection, Product } from "@/domain/catalog/types";
import type { StorefrontBrowseQuery } from "@/domain/storefront/schemas";
import type { StoreBrandingConfig } from "@/domain/tenant/branding";

export interface PublicStore {
  id: string;
  slug: string;
  name: string;
  currency: string;
  branding: StoreBrandingConfig;
}

export interface PublicProductImage {
  id: string;
  image_url: string;
  alt_text: string;
  sort_order: number;
}

export type PublicStoreCollection = Pick<Collection, "id" | "name" | "slug" | "description">;

export interface PublicStoreProduct extends Product {
  images: PublicProductImage[];
  collections: Pick<Collection, "name" | "slug">[];
}

export interface PaginatedStorefrontProducts {
  items: PublicStoreProduct[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  query: StorefrontBrowseQuery;
}
