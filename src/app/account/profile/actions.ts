"use server";

import { revalidatePath } from "next/cache";
import { AppError } from "@/domain/common/errors";
import { validateCustomerProfileFields, type CustomerProfileFieldErrors } from "@/domain/tenant/customer-profile-validation";
import { requireAuthenticatedUser } from "@/lib/auth/tenant-context";
import { ProfileService } from "@/services/profile.service";

export interface ProfileActionState {
  error?: string;
  message?: string;
  fieldErrors?: CustomerProfileFieldErrors;
}

export async function updateCustomerProfileAction(
  _prev: ProfileActionState,
  formData: FormData,
): Promise<ProfileActionState> {
  try {
    const { supabase, user } = await requireAuthenticatedUser();
    const validation = validateCustomerProfileFields(
      String(formData.get("fullName") ?? ""),
      String(formData.get("avatarUrl") ?? ""),
    );
    if (!validation.valid || !validation.values) {
      return { error: "Please correct the highlighted profile fields.", fieldErrors: validation.errors };
    }

    await ProfileService.updateMyProfile(supabase, user.id, validation.values);

    revalidatePath("/account");
    revalidatePath("/account/profile");
    return { message: "Profile updated." };
  } catch (error) {
    return {
      error: error instanceof AppError ? error.message : "Could not update profile.",
    };
  }
}
