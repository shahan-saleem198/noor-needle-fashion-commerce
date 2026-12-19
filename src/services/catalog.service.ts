import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/domain/common/errors";
import { LOW_STOCK_THRESHOLD } from "@/domain/dashboard/overview";
import {
  catalogRecordIdArraySchema,
  catalogRecordIdSchema,
  collectionInputSchema,
  inventoryQuantitySchema,
  MAX_PRODUCT_IMAGES,
  productImageInputSchema,
  productInputSchema,
  productQuerySchema,
} from "@/domain/catalog/schemas";
import type {
  Collection,
  PaginatedProductsResult,
  Product,
  ProductImage,
  ProductSortOption,
} from "@/domain/catalog/types";
import type { TenantRole } from "@/domain/tenant/types";
import { computePagination, sanitizeSearchTerm } from "@/lib/utils";

const CATALOG_WRITERS: readonly TenantRole[] = ["owner", "admin", "merchandiser"];

function assertCatalogWriter(role: TenantRole): void {
  if (!CATALOG_WRITERS.includes(role)) {
    throw new AppError("FORBIDDEN", "Your workspace role cannot manage the catalog");
  }
}

function parseOrThrow<T>(
  result: { success: true; data: T } | { success: false; error: { issues: { message: string }[] } },
): T {
  if (!result.success) {
    throw new AppError("VALIDATION_ERROR", result.error.issues[0]?.message ?? "Invalid catalog input");
  }
  return result.data;
}

function mapCatalogError(message: string, code?: string, details?: string): AppError {
  if (code === "23505") {
    const context = `${message} ${details ?? ""}`.toLowerCase();
    if (context.includes("sku")) {
      return new AppError("CONFLICT", "A product with this SKU already exists in this workspace");
    }
    if (context.includes("slug")) {
      return new AppError("CONFLICT", "A product or collection with this slug already exists in this workspace");
    }
    return new AppError("CONFLICT", "A product or collection with this slug or SKU already exists");
  }
  if (code === "23503") return new AppError("VALIDATION_ERROR", "The selected catalog records do not belong to this workspace");
  if (code === "42501") return new AppError("FORBIDDEN", "You do not have permission to change this catalog record");
  return new AppError("INTERNAL_ERROR", message || "Catalog operation failed");
}

function applyProductSort(
  query: ReturnType<ReturnType<SupabaseClient["from"]>["select"]>,
  sort: ProductSortOption,
) {
  switch (sort) {
    case "oldest":
      return query.order("created_at", { ascending: true });
    case "name_asc":
      return query.order("name", { ascending: true }).order("created_at", { ascending: false });
    case "inventory_asc":
      return query.order("inventory_quantity", { ascending: true }).order("name", { ascending: true });
    case "inventory_desc":
      return query.order("inventory_quantity", { ascending: false }).order("name", { ascending: true });
    case "newest":
    default:
      return query.order("created_at", { ascending: false });
  }
}

export class CatalogService {
  static async listProducts(supabase: SupabaseClient, tenantId: string): Promise<Product[]> {
    const id = parseOrThrow(catalogRecordIdSchema.safeParse(tenantId));
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("tenant_id", id)
      .order("created_at", { ascending: false });
    if (error) throw mapCatalogError(error.message, error.code, error.details);
    return (data ?? []) as Product[];
  }

  /**
   * Lists products with server-side tenant filtering, search, status/stock/collection
   * filters, deterministic sorting, and bounded pagination.
   */
  static async listProductsFiltered(
    supabase: SupabaseClient,
    tenantId: string,
    rawQuery: unknown = {},
  ): Promise<PaginatedProductsResult> {
    const id = parseOrThrow(catalogRecordIdSchema.safeParse(tenantId));
    const parsedQuery = parseOrThrow(productQuerySchema.safeParse(rawQuery));

    let collectionProductIds: string[] | null = null;
    if (parsedQuery.collectionId !== "all") {
      collectionProductIds = await this.listCollectionProductIds(supabase, id, parsedQuery.collectionId);
      if (collectionProductIds.length === 0) {
        return {
          items: [],
          total: 0,
          page: 1,
          pageSize: parsedQuery.pageSize,
          totalPages: 1,
        };
      }
    }

    const buildFilteredQuery = () => {
      let query = supabase.from("products").select("*", { count: "exact" }).eq("tenant_id", id);

      if (parsedQuery.status !== "all") {
        query = query.eq("status", parsedQuery.status);
      }

      if (parsedQuery.stock === "in_stock") {
        query = query.gt("inventory_quantity", 0);
      } else if (parsedQuery.stock === "low_stock") {
        query = query.gte("inventory_quantity", 1).lte("inventory_quantity", LOW_STOCK_THRESHOLD);
      } else if (parsedQuery.stock === "out_of_stock") {
        query = query.eq("inventory_quantity", 0);
      }

      if (collectionProductIds) {
        query = query.in("id", collectionProductIds);
      }

      const safeSearch = sanitizeSearchTerm(parsedQuery.search);
      if (safeSearch) {
        query = query.or(`name.ilike.%${safeSearch}%,sku.ilike.%${safeSearch}%`);
      }

      return applyProductSort(query, parsedQuery.sort);
    };

    const initialFrom = (parsedQuery.page - 1) * parsedQuery.pageSize;
    const initialTo = initialFrom + parsedQuery.pageSize - 1;
    const { data, count, error } = await buildFilteredQuery().range(initialFrom, initialTo);
    if (error) throw mapCatalogError(error.message, error.code, error.details);

    const total = count ?? (data?.length ?? 0);
    const meta = computePagination(total, parsedQuery.page, parsedQuery.pageSize);

    if (parsedQuery.page > meta.totalPages && total > 0) {
      const clamped = await buildFilteredQuery().range(meta.from, meta.to);
      if (clamped.error) throw mapCatalogError(clamped.error.message, clamped.error.code, clamped.error.details);
      return {
        items: (clamped.data ?? []) as Product[],
        total,
        page: meta.page,
        pageSize: meta.pageSize,
        totalPages: meta.totalPages,
      };
    }

    return {
      items: (data ?? []) as Product[],
      total,
      page: meta.page,
      pageSize: meta.pageSize,
      totalPages: meta.totalPages,
    };
  }

  static async getProduct(supabase: SupabaseClient, tenantId: string, productId: string): Promise<Product> {
    const id = parseOrThrow(catalogRecordIdSchema.safeParse(productId));
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("id", id)
      .maybeSingle();
    if (error) throw mapCatalogError(error.message, error.code);
    if (!data) throw new AppError("NOT_FOUND", "Product not found in this workspace");
    return data as Product;
  }

  static async listCollections(supabase: SupabaseClient, tenantId: string): Promise<Collection[]> {
    const { data, error } = await supabase
      .from("collections")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false });
    if (error) throw mapCatalogError(error.message, error.code);
    return (data ?? []) as Collection[];
  }

  static async getCollection(supabase: SupabaseClient, tenantId: string, collectionId: string): Promise<Collection> {
    const id = parseOrThrow(catalogRecordIdSchema.safeParse(collectionId));
    const { data, error } = await supabase
      .from("collections")
      .select("*")
      .eq("tenant_id", tenantId)
      .eq("id", id)
      .maybeSingle();
    if (error) throw mapCatalogError(error.message, error.code);
    if (!data) throw new AppError("NOT_FOUND", "Collection not found in this workspace");
    return data as Collection;
  }

  static async listCollectionProductIds(
    supabase: SupabaseClient,
    tenantId: string,
    collectionId: string,
  ): Promise<string[]> {
    const collection = parseOrThrow(catalogRecordIdSchema.safeParse(collectionId));
    const { data, error } = await supabase
      .from("product_collections")
      .select("product_id")
      .eq("tenant_id", tenantId)
      .eq("collection_id", collection);
    if (error) throw mapCatalogError(error.message, error.code);
    return (data ?? []).map((row: { product_id: string }) => row.product_id);
  }

  static async createProduct(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
    input: unknown,
  ): Promise<Product> {
    assertCatalogWriter(role);
    const product = parseOrThrow(productInputSchema.safeParse(input));
    const { data, error } = await supabase
      .from("products")
      .insert({ ...product, tenant_id: tenantId })
      .select("*")
      .single();
    if (error) throw mapCatalogError(error.message, error.code);
    return data as Product;
  }

  static async updateProduct(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
    productId: string,
    input: unknown,
  ): Promise<Product> {
    assertCatalogWriter(role);
    const id = parseOrThrow(catalogRecordIdSchema.safeParse(productId));
    const product = parseOrThrow(productInputSchema.safeParse(input));
    const { data, error } = await supabase
      .from("products")
      .update(product)
      .eq("tenant_id", tenantId)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw mapCatalogError(error.message, error.code);
    if (!data) throw new AppError("NOT_FOUND", "Product not found in this workspace");
    return data as Product;
  }

  static async setProductStatus(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
    productId: string,
    status: "draft" | "active" | "archived",
  ): Promise<void> {
    assertCatalogWriter(role);
    const id = parseOrThrow(catalogRecordIdSchema.safeParse(productId));
    const { data, error } = await supabase
      .from("products")
      .update({ status })
      .eq("tenant_id", tenantId)
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw mapCatalogError(error.message, error.code);
    if (!data) throw new AppError("NOT_FOUND", "Product not found in this workspace");
  }

  static async deleteProduct(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
    productId: string,
  ): Promise<void> {
    assertCatalogWriter(role);
    const product = await this.getProduct(supabase, tenantId, productId);
    if (product.status !== "archived") {
      throw new AppError("CONFLICT", "Archive this product before deleting it");
    }
    const { error } = await supabase
      .from("products")
      .delete()
      .eq("tenant_id", tenantId)
      .eq("id", product.id);
    if (error) throw mapCatalogError(error.message, error.code);
  }

  static async createCollection(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
    input: unknown,
  ): Promise<Collection> {
    assertCatalogWriter(role);
    const collection = parseOrThrow(collectionInputSchema.safeParse(input));
    const { data, error } = await supabase
      .from("collections")
      .insert({ ...collection, tenant_id: tenantId })
      .select("*")
      .single();
    if (error) throw mapCatalogError(error.message, error.code);
    return data as Collection;
  }

  static async updateCollection(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
    collectionId: string,
    input: unknown,
  ): Promise<Collection> {
    assertCatalogWriter(role);
    const id = parseOrThrow(catalogRecordIdSchema.safeParse(collectionId));
    const collection = parseOrThrow(collectionInputSchema.safeParse(input));
    const { data, error } = await supabase
      .from("collections")
      .update(collection)
      .eq("tenant_id", tenantId)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw mapCatalogError(error.message, error.code);
    if (!data) throw new AppError("NOT_FOUND", "Collection not found in this workspace");
    return data as Collection;
  }

  static async setCollectionStatus(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
    collectionId: string,
    status: "draft" | "active" | "archived",
  ): Promise<void> {
    assertCatalogWriter(role);
    const id = parseOrThrow(catalogRecordIdSchema.safeParse(collectionId));
    const { data, error } = await supabase
      .from("collections")
      .update({ status })
      .eq("tenant_id", tenantId)
      .eq("id", id)
      .select("id")
      .maybeSingle();
    if (error) throw mapCatalogError(error.message, error.code);
    if (!data) throw new AppError("NOT_FOUND", "Collection not found in this workspace");
  }

  static async deleteCollection(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
    collectionId: string,
  ): Promise<void> {
    assertCatalogWriter(role);
    const collection = await this.getCollection(supabase, tenantId, collectionId);
    if (collection.status !== "archived") {
      throw new AppError("CONFLICT", "Archive this collection before deleting it");
    }
    const { error } = await supabase
      .from("collections")
      .delete()
      .eq("tenant_id", tenantId)
      .eq("id", collection.id);
    if (error) throw mapCatalogError(error.message, error.code);
  }

  static async addProductToCollection(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
    productId: string,
    collectionId: string,
  ): Promise<void> {
    assertCatalogWriter(role);
    const product = parseOrThrow(catalogRecordIdSchema.safeParse(productId));
    const collection = parseOrThrow(catalogRecordIdSchema.safeParse(collectionId));
    const { error } = await supabase.from("product_collections").insert({
      tenant_id: tenantId,
      product_id: product,
      collection_id: collection,
    });
    if (error) throw mapCatalogError(error.message, error.code);
  }

  static async removeProductFromCollection(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
    productId: string,
    collectionId: string,
  ): Promise<void> {
    assertCatalogWriter(role);
    const product = parseOrThrow(catalogRecordIdSchema.safeParse(productId));
    const collection = parseOrThrow(catalogRecordIdSchema.safeParse(collectionId));
    const { error } = await supabase
      .from("product_collections")
      .delete()
      .eq("tenant_id", tenantId)
      .eq("product_id", product)
      .eq("collection_id", collection);
    if (error) throw mapCatalogError(error.message, error.code, error.details);
  }

  /**
   * Lists collection IDs currently assigned to a product within a verified tenant.
   */
  static async listProductCollectionIds(
    supabase: SupabaseClient,
    tenantId: string,
    productId: string,
  ): Promise<string[]> {
    const tenant = parseOrThrow(catalogRecordIdSchema.safeParse(tenantId));
    const product = parseOrThrow(catalogRecordIdSchema.safeParse(productId));
    const { data, error } = await supabase
      .from("product_collections")
      .select("collection_id")
      .eq("tenant_id", tenant)
      .eq("product_id", product);
    if (error) throw mapCatalogError(error.message, error.code, error.details);
    return (data ?? []).map((row: { collection_id: string }) => row.collection_id);
  }

  /**
   * Synchronizes collection memberships for a product after confirming that all
   * target collections belong to the same tenant.
   */
  static async syncProductCollections(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
    productId: string,
    rawCollectionIds: unknown,
  ): Promise<void> {
    assertCatalogWriter(role);
    const tenant = parseOrThrow(catalogRecordIdSchema.safeParse(tenantId));
    const product = await this.getProduct(supabase, tenant, productId);
    const desiredIds = [...new Set(parseOrThrow(catalogRecordIdArraySchema.safeParse(rawCollectionIds)))];

    if (desiredIds.length > 0) {
      const { data: validCollections, error: checkError } = await supabase
        .from("collections")
        .select("id")
        .eq("tenant_id", tenant)
        .in("id", desiredIds);
      if (checkError) throw mapCatalogError(checkError.message, checkError.code, checkError.details);
      if ((validCollections?.length ?? 0) !== desiredIds.length) {
        throw new AppError("VALIDATION_ERROR", "One or more selected collections do not belong to this workspace");
      }
    }

    const currentIds = await this.listProductCollectionIds(supabase, tenant, product.id);
    const currentSet = new Set(currentIds);
    const desiredSet = new Set(desiredIds);

    const toAdd = desiredIds.filter((id) => !currentSet.has(id));
    const toRemove = currentIds.filter((id) => !desiredSet.has(id));

    if (toRemove.length > 0) {
      const { error: delError } = await supabase
        .from("product_collections")
        .delete()
        .eq("tenant_id", tenant)
        .eq("product_id", product.id)
        .in("collection_id", toRemove);
      if (delError) throw mapCatalogError(delError.message, delError.code, delError.details);
    }

    if (toAdd.length > 0) {
      const { error: insError } = await supabase.from("product_collections").insert(
        toAdd.map((collectionId) => ({
          tenant_id: tenant,
          product_id: product.id,
          collection_id: collectionId,
        })),
      );
      if (insError) throw mapCatalogError(insError.message, insError.code, insError.details);
    }
  }

  /**
   * Updates non-negative inventory quantity for a single product in the tenant.
   */
  static async updateProductInventory(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
    productId: string,
    rawQuantity: unknown,
  ): Promise<Product> {
    assertCatalogWriter(role);
    const tenant = parseOrThrow(catalogRecordIdSchema.safeParse(tenantId));
    const id = parseOrThrow(catalogRecordIdSchema.safeParse(productId));
    const inventory_quantity = parseOrThrow(inventoryQuantitySchema.safeParse(rawQuantity));
    const { data, error } = await supabase
      .from("products")
      .update({ inventory_quantity })
      .eq("tenant_id", tenant)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw mapCatalogError(error.message, error.code, error.details);
    if (!data) throw new AppError("NOT_FOUND", "Product not found in this workspace");
    return data as Product;
  }

  /**
   * Lists ordered HTTPS images attached to a tenant product.
   */
  static async listProductImages(
    supabase: SupabaseClient,
    tenantId: string,
    productId: string,
  ): Promise<ProductImage[]> {
    const tenant = parseOrThrow(catalogRecordIdSchema.safeParse(tenantId));
    const product = parseOrThrow(catalogRecordIdSchema.safeParse(productId));
    const { data, error } = await supabase
      .from("product_images")
      .select("*")
      .eq("tenant_id", tenant)
      .eq("product_id", product)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true });
    if (error) throw mapCatalogError(error.message, error.code, error.details);
    return (data ?? []) as ProductImage[];
  }

  /**
   * Attaches a validated HTTPS image URL to a product within the tenant's max limit.
   */
  static async addProductImage(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
    productId: string,
    rawInput: unknown,
  ): Promise<ProductImage> {
    assertCatalogWriter(role);
    const tenant = parseOrThrow(catalogRecordIdSchema.safeParse(tenantId));
    const product = await this.getProduct(supabase, tenant, productId);
    const input = parseOrThrow(productImageInputSchema.safeParse(rawInput));
    const existing = await this.listProductImages(supabase, tenant, product.id);
    if (existing.length >= MAX_PRODUCT_IMAGES) {
      throw new AppError("VALIDATION_ERROR", `Products may have at most ${MAX_PRODUCT_IMAGES} images`);
    }

    const nextOrder =
      input.sort_order ?? (existing.length > 0 ? Math.max(...existing.map((img) => img.sort_order)) + 1 : 0);

    const { data, error } = await supabase
      .from("product_images")
      .insert({
        tenant_id: tenant,
        product_id: product.id,
        image_url: input.image_url,
        alt_text: input.alt_text,
        sort_order: nextOrder,
      })
      .select("*")
      .single();
    if (error) throw mapCatalogError(error.message, error.code, error.details);
    return data as ProductImage;
  }

  /**
   * Re-sequences all product images so the target image becomes primary (sort_order = 0)
   * or shifts to a requested order index within the verified tenant product.
   */
  static async reorderProductImages(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
    productId: string,
    orderedImageIds: string[],
  ): Promise<void> {
    assertCatalogWriter(role);
    const tenant = parseOrThrow(catalogRecordIdSchema.safeParse(tenantId));
    const product = await this.getProduct(supabase, tenant, productId);
    const ids = [...new Set(parseOrThrow(catalogRecordIdArraySchema.safeParse(orderedImageIds)))];
    const existing = await this.listProductImages(supabase, tenant, product.id);
    const existingIds = new Set(existing.map((img) => img.id));

    if (ids.length !== existing.length || ids.some((id) => !existingIds.has(id))) {
      throw new AppError("VALIDATION_ERROR", "Image ordering list does not match this product's images");
    }

    await Promise.all(
      ids.map(async (imageId, index) => {
        const { error } = await supabase
          .from("product_images")
          .update({ sort_order: index })
          .eq("tenant_id", tenant)
          .eq("product_id", product.id)
          .eq("id", imageId);
        if (error) throw mapCatalogError(error.message, error.code, error.details);
      }),
    );
  }

  /**
   * Promotes the selected product image to sort_order 0 (primary storefront photo).
   */
  static async setPrimaryProductImage(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
    productId: string,
    imageId: string,
  ): Promise<void> {
    const tenant = parseOrThrow(catalogRecordIdSchema.safeParse(tenantId));
    const product = parseOrThrow(catalogRecordIdSchema.safeParse(productId));
    const targetId = parseOrThrow(catalogRecordIdSchema.safeParse(imageId));
    const existing = await this.listProductImages(supabase, tenant, product);
    if (!existing.some((img) => img.id === targetId)) {
      throw new AppError("NOT_FOUND", "Product image not found in this workspace");
    }
    const nextOrder = [targetId, ...existing.filter((img) => img.id !== targetId).map((img) => img.id)];
    await this.reorderProductImages(supabase, tenant, role, product, nextOrder);
  }

  /**
   * Deletes an image record pinned to both tenant and product, then normalizes remaining sort order.
   */
  static async deleteProductImage(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
    productId: string,
    imageId: string,
  ): Promise<void> {
    assertCatalogWriter(role);
    const tenant = parseOrThrow(catalogRecordIdSchema.safeParse(tenantId));
    const product = parseOrThrow(catalogRecordIdSchema.safeParse(productId));
    const targetId = parseOrThrow(catalogRecordIdSchema.safeParse(imageId));
    const { data, error } = await supabase
      .from("product_images")
      .delete()
      .eq("tenant_id", tenant)
      .eq("product_id", product)
      .eq("id", targetId)
      .select("id")
      .maybeSingle();
    if (error) throw mapCatalogError(error.message, error.code, error.details);
    if (!data) throw new AppError("NOT_FOUND", "Product image not found in this workspace");

    const remaining = await this.listProductImages(supabase, tenant, product);
    await Promise.all(
      remaining.map(async (image, index) => {
        if (image.sort_order === index) return;
        const { error: reorderError } = await supabase
          .from("product_images")
          .update({ sort_order: index })
          .eq("tenant_id", tenant)
          .eq("product_id", product)
          .eq("id", image.id);
        if (reorderError) throw mapCatalogError(reorderError.message, reorderError.code, reorderError.details);
      }),
    );
  }
}
