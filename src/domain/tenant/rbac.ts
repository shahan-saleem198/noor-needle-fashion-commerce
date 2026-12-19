import type { TenantRole } from "./types";

export type TenantPermission =
  | "tenant:read"
  | "tenant:update"
  | "tenant:delete"
  | "branding:read"
  | "branding:update"
  | "team:read"
  | "team:manage"
  | "team:manage_owner";

const ROLE_WEIGHT: Record<TenantRole, number> = {
  owner: 40,
  admin: 30,
  merchandiser: 20,
  support: 10,
};

const ROLE_PERMISSIONS: Record<TenantRole, ReadonlySet<TenantPermission>> = {
  owner: new Set<TenantPermission>([
    "tenant:read",
    "tenant:update",
    "tenant:delete",
    "branding:read",
    "branding:update",
    "team:read",
    "team:manage",
    "team:manage_owner",
  ]),
  admin: new Set<TenantPermission>([
    "tenant:read",
    "tenant:update",
    "branding:read",
    "branding:update",
    "team:read",
    "team:manage",
  ]),
  merchandiser: new Set<TenantPermission>(["tenant:read", "branding:read", "team:read"]),
  support: new Set<TenantPermission>(["tenant:read", "branding:read", "team:read"]),
};

export function hasPermission(role: TenantRole, permission: TenantPermission): boolean {
  return ROLE_PERMISSIONS[role].has(permission);
}

export function hasAnyRole(role: TenantRole, allowedRoles: readonly TenantRole[]): boolean {
  return allowedRoles.includes(role);
}

export function isRoleAtLeast(role: TenantRole, minimumRole: TenantRole): boolean {
  return ROLE_WEIGHT[role] >= ROLE_WEIGHT[minimumRole];
}

/**
 * Determines whether an actor can assign the specified target role.
 * Admins are strictly prevented from assigning owner privileges.
 */
export function canAssignRole(actorRole: TenantRole, targetRole: TenantRole): boolean {
  if (actorRole === "owner") {
    return true;
  }
  if (actorRole === "admin") {
    return targetRole !== "owner";
  }
  return false;
}

/**
 * Determines whether an actor can modify or remove an existing membership.
 * Admins cannot modify or remove existing owners, nor promote members to owner.
 */
export function canModifyMembership(
  actorRole: TenantRole,
  targetCurrentRole: TenantRole,
  targetNextRole?: TenantRole,
): boolean {
  if (actorRole === "owner") {
    return true;
  }
  if (actorRole === "admin") {
    if (targetCurrentRole === "owner") {
      return false;
    }
    if (targetNextRole && targetNextRole === "owner") {
      return false;
    }
    return true;
  }
  return false;
}
