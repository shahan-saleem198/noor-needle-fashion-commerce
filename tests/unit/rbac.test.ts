import { describe, expect, it } from "vitest";
import {
  canAssignRole,
  canModifyMembership,
  hasAnyRole,
  hasPermission,
  isRoleAtLeast,
} from "@/domain/tenant/rbac";

describe("Tenant RBAC Matrix", () => {
  it("grants owner full tenant and owner-management permissions", () => {
    expect(hasPermission("owner", "tenant:delete")).toBe(true);
    expect(hasPermission("owner", "team:manage_owner")).toBe(true);
    expect(canAssignRole("owner", "owner")).toBe(true);
    expect(canModifyMembership("owner", "owner", "admin")).toBe(true);
  });

  it("prevents admins from assigning owner or modifying/removing owners", () => {
    expect(hasPermission("admin", "team:manage")).toBe(true);
    expect(hasPermission("admin", "team:manage_owner")).toBe(false);
    expect(canAssignRole("admin", "owner")).toBe(false);
    expect(canAssignRole("admin", "admin")).toBe(true);
    expect(canAssignRole("admin", "merchandiser")).toBe(true);
    expect(canAssignRole("admin", "support")).toBe(true);

    expect(canModifyMembership("admin", "owner")).toBe(false);
    expect(canModifyMembership("admin", "owner", "support")).toBe(false);
    expect(canModifyMembership("admin", "merchandiser", "owner")).toBe(false);
    expect(canModifyMembership("admin", "merchandiser", "admin")).toBe(true);
  });

  it("restricts merchandiser and support from team management", () => {
    expect(hasPermission("merchandiser", "team:manage")).toBe(false);
    expect(hasPermission("support", "team:manage")).toBe(false);
    expect(canAssignRole("merchandiser", "support")).toBe(false);
    expect(canModifyMembership("support", "support")).toBe(false);
    expect(hasAnyRole("merchandiser", ["owner", "admin"])).toBe(false);
    expect(isRoleAtLeast("admin", "merchandiser")).toBe(true);
    expect(isRoleAtLeast("support", "merchandiser")).toBe(false);
  });

  it("limits tenant profile and branding updates to owner and admin while permitting read access", () => {
    expect(hasPermission("owner", "tenant:update")).toBe(true);
    expect(hasPermission("owner", "branding:update")).toBe(true);
    expect(hasPermission("admin", "tenant:update")).toBe(true);
    expect(hasPermission("admin", "branding:update")).toBe(true);
    expect(hasPermission("merchandiser", "tenant:update")).toBe(false);
    expect(hasPermission("merchandiser", "branding:update")).toBe(false);
    expect(hasPermission("merchandiser", "branding:read")).toBe(true);
    expect(hasPermission("support", "tenant:update")).toBe(false);
    expect(hasPermission("support", "branding:update")).toBe(false);
    expect(hasPermission("support", "branding:read")).toBe(true);
  });
});
