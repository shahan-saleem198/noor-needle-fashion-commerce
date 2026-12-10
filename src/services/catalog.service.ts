import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/domain/common/errors";
import {
  catalogRecordIdSchema,
  collectionInputSchema,
  productInputSchema,
} from "@/domain/catalog/schemas";
import type { Collection, Product } from "@/domain/catalog/types";
import type { TenantRole } from "@/domain/tenant/types";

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

function mapCatalogError(message: string, code?: string): AppError {
  if (code === "23505") return new AppError("CONFLICT", "A product or collection with this slug or SKU already exists");
  if (code === "23503") return new AppError("VALIDATION_ERROR", "The selected catalog records do not belong to this workspace");
  if (code === "42501") return new AppError("FORBIDDEN", "You do not have permission to change this catalog record");
  return new AppError("INTERNAL_ERROR", message || "Catalog operation failed");
}

export class CatalogService {
  static async listProducts(supabase: SupabaseClient, tenantId: string): Promise<Product[]> {
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: false });
    if (error) throw mapCatalogError(error.message, error.code);
    return (data ?? []) as Product[];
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
    if (error) throw mapCatalogError(error.message, error.code);
  }
}
