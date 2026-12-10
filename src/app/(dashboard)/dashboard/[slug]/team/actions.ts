"use server";

import { revalidatePath } from "next/cache";
import { AppError } from "@/domain/common/errors";
import { tenantRoleSchema } from "@/domain/tenant/schemas";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { TenantService } from "@/services/tenant.service";

export interface TeamActionState {
  error?: string;
  message?: string;
}

export async function addMemberAction(
  slug: string,
  _prevState: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin"]);
    const parsedRole = tenantRoleSchema.safeParse(formData.get("role"));
    if (!parsedRole.success) {
      return { error: "Invalid role selected" };
    }

    await TenantService.addMemberByEmail(supabase, tenant.id, role, {
      email: String(formData.get("email") ?? ""),
      role: parsedRole.data,
    });

    revalidatePath(`/dashboard/${tenant.slug}/team`);
    return { message: "Member added to workspace." };
  } catch (err) {
    if (err instanceof AppError) {
      return { error: err.message };
    }
    return { error: "Unexpected error adding team member" };
  }
}

export async function updateMemberRoleAction(
  slug: string,
  _prevState: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin"]);
    const parsedRole = tenantRoleSchema.safeParse(formData.get("role"));
    if (!parsedRole.success) {
      return { error: "Invalid role selected" };
    }

    await TenantService.updateMemberRole(supabase, tenant.id, role, {
      membershipId: String(formData.get("membershipId") ?? ""),
      role: parsedRole.data,
    });

    revalidatePath(`/dashboard/${tenant.slug}/team`);
    return { message: "Member role updated." };
  } catch (err) {
    if (err instanceof AppError) {
      return { error: err.message };
    }
    return { error: "Unexpected error updating member role" };
  }
}

export async function removeMemberAction(
  slug: string,
  _prevState: TeamActionState,
  formData: FormData,
): Promise<TeamActionState> {
  try {
    const { supabase, tenant, role } = await requireTenantContext(slug, ["owner", "admin"]);
    const membershipId = String(formData.get("membershipId") ?? "");

    await TenantService.removeMember(supabase, tenant.id, role, membershipId);

    revalidatePath(`/dashboard/${tenant.slug}/team`);
    return { message: "Member removed from workspace." };
  } catch (err) {
    if (err instanceof AppError) {
      return { error: err.message };
    }
    return { error: "Unexpected error removing member" };
  }
}
