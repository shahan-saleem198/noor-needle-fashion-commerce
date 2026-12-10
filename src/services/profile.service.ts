import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/domain/common/errors";
import { updateProfileSchema, type UpdateProfileInput } from "@/domain/tenant/schemas";
import type { Profile } from "@/domain/tenant/types";

export class ProfileService {
  static async getMyProfile(supabase: SupabaseClient, userId: string): Promise<Profile> {
    const { data, error } = await supabase
      .from("profiles")
      .select("id, email, full_name, avatar_url, is_platform_admin, created_at, updated_at")
      .eq("id", userId)
      .single();

    if (error || !data) {
      throw new AppError("NOT_FOUND", "User profile not found");
    }

    return data as Profile;
  }

  static async updateMyProfile(
    supabase: SupabaseClient,
    userId: string,
    input: UpdateProfileInput,
  ): Promise<Profile> {
    const parsed = updateProfileSchema.safeParse(input);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid profile update",
      );
    }

    const updates: { full_name?: string | null; avatar_url?: string | null } = {};
    if (parsed.data.fullName !== undefined) {
      updates.full_name = parsed.data.fullName;
    }
    if (parsed.data.avatarUrl !== undefined) {
      updates.avatar_url = parsed.data.avatarUrl;
    }

    const { data, error } = await supabase
      .from("profiles")
      .update(updates)
      .eq("id", userId)
      .select("id, email, full_name, avatar_url, is_platform_admin, created_at, updated_at")
      .single();

    if (error || !data) {
      throw new AppError("INTERNAL_ERROR", error?.message ?? "Failed to update profile");
    }

    return data as Profile;
  }
}
