import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/domain/common/errors";
import type { Collection, Product } from "@/domain/catalog/types";
import type {
  PublicProductImage,
  PublicStore,
  PublicStoreCollection,
  PublicStoreProduct,
} from "@/domain/storefront/types";
import { tenantSlugSchema } from "@/domain/tenant/schemas";

function publicImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function normalizeStore(data: unknown): PublicStore | null {
  const candidate = Array.isArray(data) ? data[0] : data;
  if (!candidate || typeof candidate !== "object") return null;
  const store = candidate as Partial<PublicStore>;
  if (
    typeof store.id !== "string" ||
    typeof store.slug !== "string" ||
    typeof store.name !== "string" ||
    typeof store.currency !== "string"
  ) {
    return null;
  }
  return { id: store.id, slug: store.slug, name: store.name, currency: store.currency.trim() };
}

export class StorefrontService {
  static async resolveStore(supabase: SupabaseClient, rawSlug: string): Promise<PublicStore | null> {
    const parsedSlug = tenantSlugSchema.safeParse(rawSlug);
    if (!parsedSlug.success) return null;

    const { data, error } = await supabase.rpc("get_public_store_by_slug", {
      p_slug: parsedSlug.data,
    });
    if (error) throw new AppError("INTERNAL_ERROR", "Unable to load this storefront");
    return normalizeStore(data);
  }

  static async listCollections(
    supabase: SupabaseClient,
    tenantId: string,
  ): Promise<PublicStoreCollection[]> {
    const { data, error } = await supabase
      .from("collections")
      .select("id, name, slug, description")
      .eq("tenant_id", tenantId)
      .eq("status", "active")
      .order("name", { ascending: true });
    if (error) throw new AppError("INTERNAL_ERROR", "Unable to load collections");
    return (data ?? []) as PublicStoreCollection[];
  }

  static async listProducts(
    supabase: SupabaseClient,
    tenantId: string,
  ): Promise<PublicStoreProduct[]> {
    const { data, error } = await supabase
      .from("products")
      .select("id, tenant_id, name, slug, description, price, compare_at_price, sku, status, inventory_quantity, created_at, updated_at")
      .eq("tenant_id", tenantId)
      .eq("status", "active")
      .order("created_at", { ascending: false });
    if (error) throw new AppError("INTERNAL_ERROR", "Unable to load products");
    return this.enrichProducts(supabase, tenantId, (data ?? []) as Product[]);
  }

  static async getCollectionBySlug(
    supabase: SupabaseClient,
    tenantId: string,
    rawSlug: string,
  ): Promise<{ collection: PublicStoreCollection; products: PublicStoreProduct[] } | null> {
    const slug = rawSlug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;

    const { data, error } = await supabase
      .from("collections")
      .select("id, name, slug, description")
      .eq("tenant_id", tenantId)
      .eq("slug", slug)
      .eq("status", "active")
      .maybeSingle();
    if (error) throw new AppError("INTERNAL_ERROR", "Unable to load this collection");
    if (!data) return null;

    const products = await this.listProducts(supabase, tenantId);
    return {
      collection: data as PublicStoreCollection,
      products: products.filter((product) => product.collections.some((item) => item.slug === slug)),
    };
  }

  static async getProductBySlug(
    supabase: SupabaseClient,
    tenantId: string,
    rawSlug: string,
  ): Promise<PublicStoreProduct | null> {
    const slug = rawSlug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;

    const { data, error } = await supabase
      .from("products")
      .select("id, tenant_id, name, slug, description, price, compare_at_price, sku, status, inventory_quantity, created_at, updated_at")
      .eq("tenant_id", tenantId)
      .eq("slug", slug)
      .eq("status", "active")
      .maybeSingle();
    if (error) throw new AppError("INTERNAL_ERROR", "Unable to load this product");
    if (!data) return null;
    const [product] = await this.enrichProducts(supabase, tenantId, [data as Product]);
    return product ?? null;
  }

  private static async enrichProducts(
    supabase: SupabaseClient,
    tenantId: string,
    products: Product[],
  ): Promise<PublicStoreProduct[]> {
    if (!products.length) return [];
    const productIds = products.map((product) => product.id);

    const [imageResult, linkResult] = await Promise.all([
      supabase
        .from("product_images")
        .select("id, product_id, image_url, alt_text, sort_order")
        .eq("tenant_id", tenantId)
        .in("product_id", productIds)
        .order("sort_order", { ascending: true })
        .order("created_at", { ascending: true }),
      supabase
        .from("product_collections")
        .select("product_id, collection_id")
        .eq("tenant_id", tenantId)
        .in("product_id", productIds),
    ]);
    if (imageResult.error || linkResult.error) {
      throw new AppError("INTERNAL_ERROR", "Unable to load product details");
    }

    const safeImagesByProduct = new Map<string, PublicProductImage[]>();
    for (const image of (imageResult.data ?? []) as Array<PublicProductImage & { product_id: string }>) {
      if (!publicImageUrl(image.image_url)) continue;
      const items = safeImagesByProduct.get(image.product_id) ?? [];
      items.push({
        id: image.id,
        image_url: image.image_url,
        alt_text: image.alt_text,
        sort_order: image.sort_order,
      });
      safeImagesByProduct.set(image.product_id, items);
    }

    const links = (linkResult.data ?? []) as Array<{ product_id: string; collection_id: string }>;
    const collectionIds = [...new Set(links.map((link) => link.collection_id))];
    const collectionsById = new Map<string, Pick<Collection, "name" | "slug">>();
    if (collectionIds.length) {
      const { data, error } = await supabase
        .from("collections")
        .select("id, name, slug")
        .eq("tenant_id", tenantId)
        .eq("status", "active")
        .in("id", collectionIds);
      if (error) throw new AppError("INTERNAL_ERROR", "Unable to load collection navigation");
      for (const collection of (data ?? []) as Array<Collection & Pick<Collection, "id">>) {
        collectionsById.set(collection.id, { name: collection.name, slug: collection.slug });
      }
    }

    const collectionIdsByProduct = new Map<string, string[]>();
    for (const link of links) {
      const items = collectionIdsByProduct.get(link.product_id) ?? [];
      items.push(link.collection_id);
      collectionIdsByProduct.set(link.product_id, items);
    }

    return products.map((product) => ({
      ...product,
      images: safeImagesByProduct.get(product.id) ?? [],
      collections: (collectionIdsByProduct.get(product.id) ?? [])
        .map((id) => collectionsById.get(id))
        .filter((collection): collection is Pick<Collection, "name" | "slug"> => Boolean(collection)),
    }));
  }
}
