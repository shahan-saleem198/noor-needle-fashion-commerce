"use server";

import { redirect } from "next/navigation";
import { AppError } from "@/domain/common/errors";
import { requireAuthenticatedUser } from "@/lib/auth/tenant-context";
import { TenantService } from "@/services/tenant.service";

export interface CreateTenantState {
  error?: string;
}

export async function createTenantAction(
  _prevState: CreateTenantState,
  formData: FormData,
): Promise<CreateTenantState> {
  try {
    const { supabase } = await requireAuthenticatedUser();
    const tenant = await TenantService.createTenant(supabase, {
      name: String(formData.get("name") ?? ""),
      slug: String(formData.get("slug") ?? ""),
      currency: String(formData.get("currency") ?? "USD"),
    });

    redirect(`/dashboard/${tenant.slug}`);
  } catch (err) {
    if (err instanceof AppError) {
      return { error: err.message };
    }
    throw err;
  }
}
