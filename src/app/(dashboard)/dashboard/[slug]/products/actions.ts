"use server";

import { revalidatePath } from "next/cache";
import { AppError } from "@/domain/common/errors";
import { catalogStatusSchema } from "@/domain/catalog/schemas";
import type { CatalogActionState } from "@/domain/catalog/types";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { CatalogService } from "@/services/catalog.service";

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function numberValue(formData: FormData, key: string): number {
  const raw = text(formData, key);
  return raw ? Number(raw) : Number.NaN;
}

function productInput(formData: FormData) {
  const compareAt = text(formData, "compare_at_price");
  return {
    name: text(formData, "name"),
    slug: text(formData, "slug"),
    description: String(formData.get("description") ?? ""),
    price: numberValue(formData, "price"),
    compare_at_price: compareAt ? Number(compareAt) : null,
    sku: text(formData, "sku"),
    status: text(formData, "status"),
    inventory_quantity: numberValue(formData, "inventory_quantity"),
  };
}

function revalidateCatalog(slug: string, productId?: string) {
  revalidatePath(`/dashboard/${slug}`);
  revalidatePath(`/dashboard/${slug}/products`);
  if (productId) revalidatePath(`/dashboard/${slug}/products/${productId}`);
  revalidatePath(`/dashboard/${slug}/collections`);
  revalidatePath(`/store/${slug}`, "layout");
}

function actionError(error: unknown, fallback: string): CatalogActionState {
  return { error: error instanceof AppError ? error.message : fallback };
}

export async function createProductAction(
  slug: string,
  _previous: CatalogActionState,
  formData: FormData,
): Promise<CatalogActionState> {
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin", "merchandiser"]);
    const created = await CatalogService.createProduct(supabase, tenant.id, role, productInput(formData));
    if (formData.get("collections_field_present") === "1") {
      const collectionIds = formData.getAll("collection_ids").map((item) => String(item).trim()).filter(Boolean);
      if (collectionIds.length > 0) {
        await CatalogService.syncProductCollections(supabase, tenant.id, role, created.id, collectionIds);
      }
    }
    revalidateCatalog(tenant.slug, created.id);
    return { message: "Product created." };
  } catch (error) {
    return actionError(error, "Could not create the product.");
  }
}

export async function updateProductAction(
  slug: string,
  productId: string,
  _previous: CatalogActionState,
  formData: FormData,
): Promise<CatalogActionState> {
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin", "merchandiser"]);
    await CatalogService.updateProduct(supabase, tenant.id, role, productId, productInput(formData));
    if (formData.get("collections_field_present") === "1") {
      const collectionIds = formData.getAll("collection_ids").map((item) => String(item).trim()).filter(Boolean);
      await CatalogService.syncProductCollections(supabase, tenant.id, role, productId, collectionIds);
    }
    revalidateCatalog(tenant.slug, productId);
    return { message: "Product changes saved." };
  } catch (error) {
    return actionError(error, "Could not save product changes.");
  }
}

export async function setProductStatusAction(
  slug: string,
  productId: string,
  _previous: CatalogActionState,
  formData: FormData,
): Promise<CatalogActionState> {
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin", "merchandiser"]);
    const status = catalogStatusSchema.safeParse(formData.get("status"));
    if (!status.success) return { error: "Choose a valid product status." };
    await CatalogService.setProductStatus(supabase, tenant.id, role, productId, status.data);
    revalidateCatalog(tenant.slug, productId);
    return { message: `Product marked ${status.data}.` };
  } catch (error) {
    return actionError(error, "Could not update product status.");
  }
}

export async function updateProductInventoryAction(
  slug: string,
  productId: string,
  _previous: CatalogActionState,
  formData: FormData,
): Promise<CatalogActionState> {
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin", "merchandiser"]);
    await CatalogService.updateProductInventory(
      supabase,
      tenant.id,
      role,
      productId,
      numberValue(formData, "inventory_quantity"),
    );
    revalidateCatalog(tenant.slug, productId);
    return { message: "Inventory updated." };
  } catch (error) {
    return actionError(error, "Could not update inventory.");
  }
}

export async function deleteProductAction(
  slug: string,
  productId: string,
  _previous: CatalogActionState,
  _formData: FormData,
): Promise<CatalogActionState> {
  void _previous;
  void _formData;
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin", "merchandiser"]);
    await CatalogService.deleteProduct(supabase, tenant.id, role, productId);
    revalidateCatalog(tenant.slug);
    return { message: "Archived product permanently deleted." };
  } catch (error) {
    return actionError(error, "Could not delete the product.");
  }
}

export async function addProductImageAction(
  slug: string,
  productId: string,
  _previous: CatalogActionState,
  formData: FormData,
): Promise<CatalogActionState> {
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin", "merchandiser"]);
    await CatalogService.addProductImage(supabase, tenant.id, role, productId, {
      image_url: text(formData, "image_url"),
      alt_text: text(formData, "alt_text"),
    });
    revalidateCatalog(tenant.slug, productId);
    return { message: "Product image added." };
  } catch (error) {
    return actionError(error, "Could not add product image.");
  }
}

export async function setPrimaryProductImageAction(
  slug: string,
  productId: string,
  imageId: string,
  _previous: CatalogActionState,
  _formData: FormData,
): Promise<CatalogActionState> {
  void _previous;
  void _formData;
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin", "merchandiser"]);
    await CatalogService.setPrimaryProductImage(supabase, tenant.id, role, productId, imageId);
    revalidateCatalog(tenant.slug, productId);
    return { message: "Primary image updated." };
  } catch (error) {
    return actionError(error, "Could not update primary image.");
  }
}

export async function moveProductImageAction(
  slug: string,
  productId: string,
  imageId: string,
  direction: "up" | "down",
  _previous: CatalogActionState,
  _formData: FormData,
): Promise<CatalogActionState> {
  void _previous;
  void _formData;
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin", "merchandiser"]);
    const images = await CatalogService.listProductImages(supabase, tenant.id, productId);
    const index = images.findIndex((img) => img.id === imageId);
    if (index === -1) return { error: "Product image not found." };
    const swapIndex = direction === "up" ? index - 1 : index + 1;
    if (swapIndex < 0 || swapIndex >= images.length) return { message: "Image order unchanged." };
    const nextOrder = images.map((img) => img.id);
    [nextOrder[index], nextOrder[swapIndex]] = [nextOrder[swapIndex]!, nextOrder[index]!];
    await CatalogService.reorderProductImages(supabase, tenant.id, role, productId, nextOrder);
    revalidateCatalog(tenant.slug, productId);
    return { message: "Image order updated." };
  } catch (error) {
    return actionError(error, "Could not reorder images.");
  }
}

export async function deleteProductImageAction(
  slug: string,
  productId: string,
  imageId: string,
  _previous: CatalogActionState,
  _formData: FormData,
): Promise<CatalogActionState> {
  void _previous;
  void _formData;
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin", "merchandiser"]);
    await CatalogService.deleteProductImage(supabase, tenant.id, role, productId, imageId);
    revalidateCatalog(tenant.slug, productId);
    return { message: "Product image removed." };
  } catch (error) {
    return actionError(error, "Could not remove product image.");
  }
}
