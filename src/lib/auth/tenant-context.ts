import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { AppError } from "@/domain/common/errors";
import { hasAnyRole } from "@/domain/tenant/rbac";
import type { Tenant, TenantRole } from "@/domain/tenant/types";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { TenantService } from "@/services/tenant.service";

export interface AuthenticatedContext {
  supabase: SupabaseClient;
  user: User;
}

export interface VerifiedTenantContext extends AuthenticatedContext {
  tenant: Tenant;
  role: TenantRole;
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
