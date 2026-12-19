"use server";

import { revalidatePath } from "next/cache";
import { AppError } from "@/domain/common/errors";
import { DEFAULT_STORE_BRANDING, storeBrandingSchema } from "@/domain/tenant/branding";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { TenantService } from "@/services/tenant.service";

export interface BrandingActionState {
  error?: string;
  message?: string;
}

export async function saveStoreBrandingAction(
  slug: string,
  _previous: BrandingActionState,
  formData: FormData,
): Promise<BrandingActionState> {
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin"]);
    const parsed = storeBrandingSchema.safeParse({
      version: 1,
      presetId: String(formData.get("presetId") ?? DEFAULT_STORE_BRANDING.presetId),
      primaryColor: String(formData.get("primaryColor") ?? ""),
      secondaryColor: String(formData.get("secondaryColor") ?? ""),
      backgroundColor: String(formData.get("backgroundColor") ?? ""),
      textColor: String(formData.get("textColor") ?? ""),
      headingFont: String(formData.get("headingFont") ?? DEFAULT_STORE_BRANDING.headingFont),
      bodyFont: String(formData.get("bodyFont") ?? DEFAULT_STORE_BRANDING.bodyFont),
      borderRadius: String(formData.get("borderRadius") ?? DEFAULT_STORE_BRANDING.borderRadius),
      tagline: String(formData.get("tagline") ?? ""),
      logoUrl: String(formData.get("logoUrl") ?? ""),
      faviconUrl: String(formData.get("faviconUrl") ?? ""),
      bannerUrl: String(formData.get("bannerUrl") ?? ""),
    });

    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Enter valid branding settings." };
    }

    await TenantService.updateStoreBranding(supabase, tenant.id, role, parsed.data);

    revalidatePath(`/dashboard/${tenant.slug}`);
    revalidatePath(`/dashboard/${tenant.slug}/branding`);
    revalidatePath(`/store/${tenant.slug}`, "layout");

    return { message: "Store branding published." };
  } catch (error) {
    return {
      error: error instanceof AppError ? error.message : "Could not save store branding.",
    };
  }
}

export async function resetStoreBrandingAction(
  slug: string,
  _previous: BrandingActionState,
  _formData: FormData,
): Promise<BrandingActionState> {
  void _previous;
  void _formData;
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin"]);
    await TenantService.updateStoreBranding(supabase, tenant.id, role, DEFAULT_STORE_BRANDING);

    revalidatePath(`/dashboard/${tenant.slug}`);
    revalidatePath(`/dashboard/${tenant.slug}/branding`);
    revalidatePath(`/store/${tenant.slug}`, "layout");

    return { message: "Branding reset to default SHAHCART theme." };
  } catch (error) {
    return {
      error: error instanceof AppError ? error.message : "Could not reset store branding.",
    };
  }
}
