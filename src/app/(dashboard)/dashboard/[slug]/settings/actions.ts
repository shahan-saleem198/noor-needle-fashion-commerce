"use server";

import { revalidatePath } from "next/cache";
import { AppError } from "@/domain/common/errors";
import { updateStoreProfileSchema } from "@/domain/tenant/schemas";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { TenantService } from "@/services/tenant.service";

export interface SettingsActionState {
  error?: string;
  message?: string;
}

export async function updateStoreProfileAction(
  slug: string,
  _previous: SettingsActionState,
  formData: FormData,
): Promise<SettingsActionState> {
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin"]);
    const parsed = updateStoreProfileSchema.safeParse({
      name: String(formData.get("name") ?? ""),
      currency: String(formData.get("currency") ?? ""),
    });
    if (!parsed.success) {
      return { error: parsed.error.issues[0]?.message ?? "Enter valid store settings." };
    }

    await TenantService.updateStoreProfile(supabase, tenant.id, role, parsed.data);

    revalidatePath(`/dashboard/${tenant.slug}`);
    revalidatePath(`/dashboard/${tenant.slug}/settings`);
    revalidatePath(`/dashboard/${tenant.slug}/branding`);
    revalidatePath("/onboarding");
    revalidatePath(`/store/${tenant.slug}`, "layout");

    return { message: "Store profile updated." };
  } catch (error) {
    return {
      error: error instanceof AppError ? error.message : "Could not save store settings.",
    };
  }
}
