import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { AppError } from "@/domain/common/errors";
import { hasAnyRole } from "@/domain/tenant/rbac";
import type { Profile, Tenant, TenantRole } from "@/domain/tenant/types";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { ProfileService } from "@/services/profile.service";
import { TenantService } from "@/services/tenant.service";

export interface AuthenticatedContext {
  supabase: SupabaseClient;
  user: User;
}

export interface VerifiedTenantContext extends AuthenticatedContext {
  tenant: Tenant;
  role: TenantRole;
}

export interface PlatformAdminContext extends AuthenticatedContext {
  profile: Profile;
}

/**
 * Verifies the user's session via Supabase Auth server (getUser) rather than
 * trusting unverified cookie claims.
 */
export async function requireAuthenticatedUser(): Promise<AuthenticatedContext> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    throw new AppError("UNAUTHORIZED", "Authentication required");
  }

  return { supabase, user };
}

/**
 * Resolves and verifies tenant membership + RBAC role strictly server-side from
 * the route slug and authenticated user. Never trusts client-supplied tenant IDs
 * or x-tenant-* headers.
 */
export async function requireTenantContext(
  slug: string,
  allowedRoles?: readonly TenantRole[],
): Promise<VerifiedTenantContext> {
  const { supabase, user } = await requireAuthenticatedUser();
  const { tenant, role } = await TenantService.getTenantBySlugForUser(supabase, slug, user.id);

  if (allowedRoles && !hasAnyRole(role, allowedRoles)) {
    throw new AppError("FORBIDDEN", "Insufficient role permissions for this workspace");
  }

  return { supabase, user, tenant, role };
}

/**
 * Verifies platform Super Admin authority strictly server-side from the
 * authenticated user's `profiles.is_platform_admin` flag. Tenant owner/admin
 * roles never grant platform admin access.
 */
export async function requirePlatformAdmin(): Promise<PlatformAdminContext> {
  const { supabase, user } = await requireAuthenticatedUser();
  const profile = await ProfileService.getMyProfile(supabase, user.id);

  if (profile.is_platform_admin !== true) {
    throw new AppError("FORBIDDEN", "Platform administrator access required");
  }

  return { supabase, user, profile };
}
