import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { AppError } from "@/domain/common/errors";
import { canAssignRole, canModifyMembership, hasAnyRole } from "@/domain/tenant/rbac";
import {
  addTenantMemberSchema,
  createTenantSchema,
  tenantSlugSchema,
  updateTenantMemberRoleSchema,
  type AddTenantMemberInput,
  type CreateTenantInput,
  type UpdateTenantMemberRoleInput,
} from "@/domain/tenant/schemas";
import type {
  Tenant,
  TenantMembership,
  TenantMembershipWithProfile,
  TenantRole,
  TenantSummary,
} from "@/domain/tenant/types";

interface MembershipRowWithTenant {
  role: TenantRole;
  tenant: Tenant | Tenant[] | null;
}

interface MembershipRowWithProfile {
  id: string;
  tenant_id: string;
  user_id: string;
  role: TenantRole;
  invited_by: string | null;
  created_at: string;
  updated_at: string;
  profile:
    | { id: string; email: string; full_name: string | null; avatar_url: string | null }
    | { id: string; email: string; full_name: string | null; avatar_url: string | null }[]
    | null;
}

function unwrapSingle<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }
  return value;
}

/**
 * All queries use the caller's cookie-bound Supabase client so PostgreSQL RLS
 * enforces strict tenant isolation on every operation.
 */
export class TenantService {
  static async listUserTenants(supabase: SupabaseClient): Promise<TenantSummary[]> {
    const { data, error } = await supabase
      .from("tenant_memberships")
      .select("role, tenant:tenants(*)")
      .order("created_at", { ascending: true });

    if (error) {
      throw new AppError("INTERNAL_ERROR", `Failed to load workspaces: ${error.message}`);
    }

    const rows = (data ?? []) as unknown as MembershipRowWithTenant[];
    const summaries: TenantSummary[] = [];

    for (const row of rows) {
      const tenant = unwrapSingle(row.tenant);
      if (tenant) {
        summaries.push({ tenant, role: row.role });
      }
    }

    return summaries;
  }

  static async getTenantBySlugForUser(
    supabase: SupabaseClient,
    rawSlug: string,
    userId: string,
  ): Promise<TenantSummary> {
    const parsedSlug = tenantSlugSchema.safeParse(rawSlug);
    if (!parsedSlug.success) {
      throw new AppError("NOT_FOUND", "Workspace not found");
    }

    const { data: tenant, error: tenantError } = await supabase
      .from("tenants")
      .select("*")
      .eq("slug", parsedSlug.data)
      .maybeSingle();

    if (tenantError) {
      throw new AppError("INTERNAL_ERROR", `Failed to verify workspace: ${tenantError.message}`);
    }
    if (!tenant) {
      throw new AppError("NOT_FOUND", "Workspace not found");
    }

    const { data: membership, error: membershipError } = await supabase
      .from("tenant_memberships")
      .select("role")
      .eq("tenant_id", tenant.id)
      .eq("user_id", userId)
      .maybeSingle();

    if (membershipError) {
      throw new AppError(
        "INTERNAL_ERROR",
        `Failed to verify workspace membership: ${membershipError.message}`,
      );
    }
    if (!membership) {
      throw new AppError("FORBIDDEN", "You do not have access to this workspace");
    }

    return {
      tenant: tenant as Tenant,
      role: membership.role as TenantRole,
    };
  }

  static async createTenant(
    supabase: SupabaseClient,
    input: CreateTenantInput,
  ): Promise<Tenant> {
    const parsed = createTenantSchema.safeParse(input);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid store input",
      );
    }

    const { data, error } = await supabase.rpc("create_tenant_with_owner", {
      p_name: parsed.data.name,
      p_slug: parsed.data.slug,
      p_currency: parsed.data.currency,
    });

    if (error) {
      if (error.code === "23505") {
        throw new AppError("CONFLICT", "A store with this slug already exists");
      }
      throw new AppError("INTERNAL_ERROR", error.message);
    }

    if (!data) {
      throw new AppError("INTERNAL_ERROR", "Store creation returned no record");
    }

    return data as Tenant;
  }

  static async listMembers(
    supabase: SupabaseClient,
    tenantId: string,
  ): Promise<TenantMembershipWithProfile[]> {
    const { data, error } = await supabase
      .from("tenant_memberships")
      .select(
        "id, tenant_id, user_id, role, invited_by, created_at, updated_at, profile:profiles!tenant_memberships_user_id_fkey(id, email, full_name, avatar_url)",
      )
      .eq("tenant_id", tenantId)
      .order("created_at", { ascending: true });

    if (error) {
      throw new AppError("INTERNAL_ERROR", `Failed to load team members: ${error.message}`);
    }

    const rows = (data ?? []) as unknown as MembershipRowWithProfile[];
    return rows.map((row) => {
      const profile = unwrapSingle(row.profile) ?? {
        id: row.user_id,
        email: "unknown",
        full_name: null,
        avatar_url: null,
      };
      return {
        id: row.id,
        tenant_id: row.tenant_id,
        user_id: row.user_id,
        role: row.role,
        invited_by: row.invited_by,
        created_at: row.created_at,
        updated_at: row.updated_at,
        profile,
      };
    });
  }

  static async addMemberByEmail(
    supabase: SupabaseClient,
    tenantId: string,
    actorRole: TenantRole,
    input: AddTenantMemberInput,
  ): Promise<TenantMembership> {
    if (!hasAnyRole(actorRole, ["owner", "admin"])) {
      throw new AppError("FORBIDDEN", "Only owners and admins can add team members");
    }

    const parsed = addTenantMemberSchema.safeParse(input);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid member details",
      );
    }

    if (!canAssignRole(actorRole, parsed.data.role)) {
      throw new AppError("FORBIDDEN", "Admins cannot assign the owner role");
    }

    const { data, error } = await supabase.rpc("add_tenant_member_by_email", {
      p_tenant_id: tenantId,
      p_email: parsed.data.email,
      p_role: parsed.data.role,
    });

    if (error) {
      if (error.code === "23505") {
        throw new AppError("CONFLICT", "This user is already a member of the workspace");
      }
      if (error.code === "P0002") {
        throw new AppError("NOT_FOUND", error.message);
      }
      if (error.code === "42501") {
        throw new AppError("FORBIDDEN", error.message);
      }
      throw new AppError("INTERNAL_ERROR", error.message);
    }

    return data as TenantMembership;
  }

  static async updateMemberRole(
    supabase: SupabaseClient,
    tenantId: string,
    actorRole: TenantRole,
    input: UpdateTenantMemberRoleInput,
  ): Promise<TenantMembership> {
    if (!hasAnyRole(actorRole, ["owner", "admin"])) {
      throw new AppError("FORBIDDEN", "Only owners and admins can update member roles");
    }

    const parsed = updateTenantMemberRoleSchema.safeParse(input);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid role update input",
      );
    }

    const { data: target, error: fetchError } = await supabase
      .from("tenant_memberships")
      .select("id, tenant_id, role")
      .eq("id", parsed.data.membershipId)
      .eq("tenant_id", tenantId)
      .maybeSingle();

    if (fetchError) {
      throw new AppError("INTERNAL_ERROR", fetchError.message);
    }
    if (!target) {
      throw new AppError("NOT_FOUND", "Membership record not found");
    }

    const currentRole = target.role as TenantRole;
    if (!canModifyMembership(actorRole, currentRole, parsed.data.role)) {
      throw new AppError(
        "FORBIDDEN",
        "Admins cannot modify owners or promote members to owner",
      );
    }

    const { data, error } = await supabase
      .from("tenant_memberships")
      .update({ role: parsed.data.role })
      .eq("id", parsed.data.membershipId)
      .eq("tenant_id", tenantId)
      .select("*")
      .single();

    if (error) {
      if (error.code === "23514") {
        throw new AppError("CONFLICT", "Cannot demote the last remaining owner");
      }
      if (error.code === "42501") {
        throw new AppError("FORBIDDEN", error.message);
      }
      throw new AppError("INTERNAL_ERROR", error.message);
    }

    return data as TenantMembership;
  }

  static async removeMember(
    supabase: SupabaseClient,
    tenantId: string,
    actorRole: TenantRole,
    membershipId: string,
  ): Promise<void> {
    if (!hasAnyRole(actorRole, ["owner", "admin"])) {
      throw new AppError("FORBIDDEN", "Only owners and admins can remove team members");
    }

    const { data: target, error: fetchError } = await supabase
      .from("tenant_memberships")
      .select("id, role")
      .eq("id", membershipId)
      .eq("tenant_id", tenantId)
      .maybeSingle();

    if (fetchError) {
      throw new AppError("INTERNAL_ERROR", fetchError.message);
    }
    if (!target) {
      throw new AppError("NOT_FOUND", "Membership record not found");
    }

    if (!canModifyMembership(actorRole, target.role as TenantRole)) {
      throw new AppError("FORBIDDEN", "Admins cannot remove an owner");
    }

    const { error } = await supabase
      .from("tenant_memberships")
      .delete()
      .eq("id", membershipId)
      .eq("tenant_id", tenantId);

    if (error) {
      if (error.code === "23514") {
        throw new AppError("CONFLICT", "Cannot remove the last remaining owner");
      }
      if (error.code === "42501") {
        throw new AppError("FORBIDDEN", error.message);
      }
      throw new AppError("INTERNAL_ERROR", error.message);
    }
  }
}
