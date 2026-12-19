"use server";

import { revalidatePath } from "next/cache";
import { AppError } from "@/domain/common/errors";
import { catalogRecordIdSchema, catalogStatusSchema } from "@/domain/catalog/schemas";
import type { CatalogActionState } from "@/domain/catalog/types";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { CatalogService } from "@/services/catalog.service";

function text(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function collectionInput(formData: FormData) {
  return {
    name: text(formData, "name"),
    slug: text(formData, "slug"),
    description: String(formData.get("description") ?? ""),
    status: text(formData, "status"),
  };
}

function revalidateCatalog(slug: string, collectionId?: string) {
  revalidatePath(`/dashboard/${slug}`);
  revalidatePath(`/dashboard/${slug}/collections`);
  revalidatePath(`/dashboard/${slug}/products`);
  if (collectionId) revalidatePath(`/dashboard/${slug}/collections/${collectionId}`);
  revalidatePath(`/store/${slug}`, "layout");
}

function actionError(error: unknown, fallback: string): CatalogActionState {
  return { error: error instanceof AppError ? error.message : fallback };
}

export async function createCollectionAction(
  slug: string,
  _previous: CatalogActionState,
  formData: FormData,
): Promise<CatalogActionState> {
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin", "merchandiser"]);
    await CatalogService.createCollection(supabase, tenant.id, role, collectionInput(formData));
    revalidateCatalog(tenant.slug);
    return { message: "Collection created." };
  } catch (error) {
    return actionError(error, "Could not create the collection.");
  }
}

export async function updateCollectionAction(
  slug: string,
  collectionId: string,
  _previous: CatalogActionState,
  formData: FormData,
): Promise<CatalogActionState> {
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin", "merchandiser"]);
    await CatalogService.updateCollection(supabase, tenant.id, role, collectionId, collectionInput(formData));
    revalidateCatalog(tenant.slug, collectionId);
    return { message: "Collection changes saved." };
  } catch (error) {
    return actionError(error, "Could not save collection changes.");
  }
}

export async function setCollectionStatusAction(
  slug: string,
  collectionId: string,
  _previous: CatalogActionState,
  formData: FormData,
): Promise<CatalogActionState> {
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin", "merchandiser"]);
    const status = catalogStatusSchema.safeParse(formData.get("status"));
    if (!status.success) return { error: "Choose a valid collection status." };
    await CatalogService.setCollectionStatus(supabase, tenant.id, role, collectionId, status.data);
    revalidateCatalog(tenant.slug, collectionId);
    return { message: `Collection marked ${status.data}.` };
  } catch (error) {
    return actionError(error, "Could not update collection status.");
  }
}

export async function deleteCollectionAction(
  slug: string,
  collectionId: string,
  _previous: CatalogActionState,
  _formData: FormData,
): Promise<CatalogActionState> {
  void _previous;
  void _formData;
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin", "merchandiser"]);
    await CatalogService.deleteCollection(supabase, tenant.id, role, collectionId);
    revalidateCatalog(tenant.slug);
    return { message: "Archived collection permanently deleted." };
  } catch (error) {
    return actionError(error, "Could not delete the collection.");
  }
}

export async function addProductToCollectionAction(
  slug: string,
  collectionId: string,
  _previous: CatalogActionState,
  formData: FormData,
): Promise<CatalogActionState> {
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin", "merchandiser"]);
    const productId = catalogRecordIdSchema.safeParse(formData.get("product_id"));
    if (!productId.success) return { error: "Choose a product from this workspace." };
    await CatalogService.addProductToCollection(supabase, tenant.id, role, productId.data, collectionId);
    revalidateCatalog(tenant.slug, collectionId);
    return { message: "Product added to collection." };
  } catch (error) {
    return actionError(error, "Could not add product to collection.");
  }
}

export async function removeProductFromCollectionAction(
  slug: string,
  collectionId: string,
  _previous: CatalogActionState,
  formData: FormData,
): Promise<CatalogActionState> {
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin", "merchandiser"]);
    const productId = catalogRecordIdSchema.safeParse(formData.get("product_id"));
    if (!productId.success) return { error: "Invalid product selection." };
    await CatalogService.removeProductFromCollection(supabase, tenant.id, role, productId.data, collectionId);
    revalidateCatalog(tenant.slug, collectionId);
    return { message: "Product removed from collection." };
  } catch (error) {
    return actionError(error, "Could not remove product from collection.");
  }
}
