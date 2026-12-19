import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { uuidSchema } from "@/domain/commerce/schemas";
import { AppError } from "@/domain/common/errors";
import type { Collection, Product } from "@/domain/catalog/types";
import { storefrontQuerySchema } from "@/domain/storefront/schemas";
import type {
  PaginatedStorefrontProducts,
  PublicProductImage,
  PublicStore,
  PublicStoreCollection,
  PublicStoreProduct,
} from "@/domain/storefront/types";
import { DEFAULT_STORE_BRANDING, resolveStoreBranding } from "@/domain/tenant/branding";
import { tenantSlugSchema } from "@/domain/tenant/schemas";
import { computePagination, sanitizeSearchTerm } from "@/lib/utils";

function publicImageUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password;
  } catch {
    return false;
  }
}

function normalizeStore(data: unknown): Omit<PublicStore, "branding"> | null {
  const candidate = Array.isArray(data) ? data[0] : data;
  if (!candidate || typeof candidate !== "object") return null;
  const store = candidate as Partial<Omit<PublicStore, "branding">>;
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
    const baseStore = normalizeStore(data);
    if (!baseStore) return null;

    let branding = DEFAULT_STORE_BRANDING;
    if (typeof supabase.auth?.getSession === "function") {
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData?.session) {
          const { data: tenantRow } = await supabase
            .from("tenants")
            .select("theme_config")
            .eq("id", baseStore.id)
            .maybeSingle();
          if (tenantRow && "theme_config" in tenantRow) {
            branding = resolveStoreBranding(tenantRow.theme_config);
          }
        }
      } catch {
        // Anon or non-member callers cleanly fall back to the default SHAHCART theme.
      }
    }

    return { ...baseStore, branding };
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

  /**
   * Browses active storefront products with server-side tenant isolation, search,
   * collection, price range, availability filters, sorting, and pagination.
   */
  static async browseProducts(
    supabase: SupabaseClient,
    tenantId: string,
    rawQuery: unknown = {},
  ): Promise<PaginatedStorefrontProducts> {
    const parsedTenantId = uuidSchema.safeParse(tenantId);
    if (!parsedTenantId.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid store identifier");
    }
    const id = parsedTenantId.data;
    const parsed = storefrontQuerySchema.safeParse(rawQuery);
    const query = parsed.success ? parsed.data : storefrontQuerySchema.parse({});

    let collectionProductIds: string[] | null = null;
    if (query.collection !== "all") {
      const { data: colRow, error: colErr } = await supabase
        .from("collections")
        .select("id")
        .eq("tenant_id", id)
        .eq("slug", query.collection)
        .eq("status", "active")
        .maybeSingle();
      if (colErr) throw new AppError("INTERNAL_ERROR", "Unable to filter by collection");
      if (!colRow) {
        return { items: [], total: 0, page: 1, pageSize: query.pageSize, totalPages: 1, query };
      }

      const { data: links, error: linksErr } = await supabase
        .from("product_collections")
        .select("product_id")
        .eq("tenant_id", id)
        .eq("collection_id", (colRow as { id: string }).id);
      if (linksErr) throw new AppError("INTERNAL_ERROR", "Unable to load collection products");
      collectionProductIds = (links ?? []).map((row: { product_id: string }) => row.product_id);
      if (collectionProductIds.length === 0) {
        return { items: [], total: 0, page: 1, pageSize: query.pageSize, totalPages: 1, query };
      }
    }

    const buildQuery = () => {
      let builder = supabase
        .from("products")
        .select(
          "id, tenant_id, name, slug, description, price, compare_at_price, sku, status, inventory_quantity, created_at, updated_at",
          { count: "exact" },
        )
        .eq("tenant_id", id)
        .eq("status", "active");

      if (query.availability === "in_stock") {
        builder = builder.gt("inventory_quantity", 0);
      }
      if (query.minPrice !== undefined) {
        builder = builder.gte("price", query.minPrice);
      }
      if (query.maxPrice !== undefined) {
        builder = builder.lte("price", query.maxPrice);
      }
      if (collectionProductIds) {
        builder = builder.in("id", collectionProductIds);
      }

      const safeSearch = sanitizeSearchTerm(query.search);
      if (safeSearch) {
        builder = builder.or(
          `name.ilike.%${safeSearch}%,description.ilike.%${safeSearch}%,sku.ilike.%${safeSearch}%`,
        );
      }

      if (query.sort === "price_asc") {
        return builder.order("price", { ascending: true }).order("created_at", { ascending: false });
      }
      if (query.sort === "price_desc") {
        return builder.order("price", { ascending: false }).order("created_at", { ascending: false });
      }
      return builder.order("created_at", { ascending: false });
    };

    const initialFrom = (query.page - 1) * query.pageSize;
    const initialTo = initialFrom + query.pageSize - 1;
    const { data, count, error } = await buildQuery().range(initialFrom, initialTo);
    if (error) throw new AppError("INTERNAL_ERROR", "Unable to load products");

    const total = count ?? (data?.length ?? 0);
    const meta = computePagination(total, query.page, query.pageSize);
    let pageRows = (data ?? []) as Product[];

    if (query.page > meta.totalPages && total > 0) {
      const clamped = await buildQuery().range(meta.from, meta.to);
      if (clamped.error) throw new AppError("INTERNAL_ERROR", "Unable to load products");
      pageRows = (clamped.data ?? []) as Product[];
    }

    const enriched = await this.enrichProducts(supabase, id, pageRows);
    return {
      items: enriched,
      total,
      page: meta.page,
      pageSize: meta.pageSize,
      totalPages: meta.totalPages,
      query,
    };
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

  /**
   * Resolves the first valid public HTTPS image per product ID for active storefront
   * views such as the shopping bag without trusting browser-supplied image URLs.
   */
  static async listPrimaryImagesByProduct(
    supabase: SupabaseClient,
    tenantId: string,
    productIds: readonly string[],
  ): Promise<Record<string, PublicProductImage>> {
    const uniqueIds = [...new Set(productIds.filter(Boolean))];
    if (uniqueIds.length === 0) return {};

    const { data, error } = await supabase
      .from("product_images")
      .select("id, product_id, image_url, alt_text, sort_order")
      .eq("tenant_id", tenantId)
      .in("product_id", uniqueIds)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) return {};

    const primaryByProduct: Record<string, PublicProductImage> = {};
    for (const image of (data ?? []) as Array<PublicProductImage & { product_id: string }>) {
      if (primaryByProduct[image.product_id] || !publicImageUrl(image.image_url)) continue;
      primaryByProduct[image.product_id] = {
        id: image.id,
        image_url: image.image_url,
        alt_text: image.alt_text,
        sort_order: image.sort_order,
      };
    }
    return primaryByProduct;
  }
}
