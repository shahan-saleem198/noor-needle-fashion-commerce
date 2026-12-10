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

function revalidateCatalog(slug: string) {
  revalidatePath(`/dashboard/${slug}/products`);
  revalidatePath(`/dashboard/${slug}/collections`);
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
    await CatalogService.createProduct(supabase, tenant.id, role, productInput(formData));
    revalidateCatalog(tenant.slug);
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
    revalidateCatalog(tenant.slug);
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
    revalidateCatalog(tenant.slug);
    return { message: `Product marked ${status.data}.` };
  } catch (error) {
    return actionError(error, "Could not update product status.");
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
