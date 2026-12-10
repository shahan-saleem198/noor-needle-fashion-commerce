import type { Collection, Product } from "@/domain/catalog/types";

export interface PublicStore {
  id: string;
  slug: string;
  name: string;
  currency: string;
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
