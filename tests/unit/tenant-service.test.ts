import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { TenantService } from "@/services/tenant.service";

function createMockSupabase(overrides?: {
  rpcResult?: { data: unknown; error: { code?: string; message: string } | null };
  membershipLookup?: { data: { id: string; tenant_id: string; role: string } | null; error: null };
  deleteError?: { code?: string; message: string } | null;
}) {
  const rpc = vi.fn().mockResolvedValue(
    overrides?.rpcResult ?? { data: null, error: null },
  );

  const maybeSingle = vi.fn().mockResolvedValue(
    overrides?.membershipLookup ?? { data: null, error: null },
  );

  const eqChain = {
    eq: vi.fn(),
    maybeSingle,
  };
  eqChain.eq.mockReturnValue(eqChain);

  const deleteEqChain = {
    eq: vi.fn(),
    then: (resolve: (val: { error: { code?: string; message: string } | null }) => void) =>
      resolve({ error: overrides?.deleteError ?? null }),
  };
  deleteEqChain.eq.mockReturnValue(deleteEqChain);

  const from = vi.fn().mockReturnValue({
    select: vi.fn().mockReturnValue(eqChain),
    delete: vi.fn().mockReturnValue(deleteEqChain),
  });

  return { rpc, from } as unknown as SupabaseClient;
}

describe("TenantService RBAC & Error Guards", () => {
  it("prevents admins from assigning the owner role", async () => {
    const supabase = createMockSupabase();
    await expect(
      TenantService.addMemberByEmail(supabase, "tenant-1", "admin", {
        email: "user@example.com",
        role: "owner",
      }),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("prevents admins from modifying an existing owner membership", async () => {
    const supabase = createMockSupabase({
      membershipLookup: {
        data: { id: "m-1", tenant_id: "tenant-1", role: "owner" },
        error: null,
      },
    });

    await expect(
      TenantService.updateMemberRole(supabase, "tenant-1", "admin", {
        membershipId: "11111111-1111-4111-8111-111111111111",
        role: "support",
      }),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });

  it("maps PostgreSQL last-owner trigger constraint (23514) to CONFLICT", async () => {
    const supabase = createMockSupabase({
      membershipLookup: {
        data: { id: "m-owner", tenant_id: "tenant-1", role: "owner" },
        error: null,
      },
      deleteError: {
        code: "23514",
        message: "Cannot remove or demote the last owner of a tenant",
      },
    });

    await expect(
      TenantService.removeMember(supabase, "tenant-1", "owner", "m-owner"),
    ).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("maps duplicate tenant slug (23505) to CONFLICT", async () => {
    const supabase = createMockSupabase({
      rpcResult: {
        data: null,
        error: { code: "23505", message: "duplicate key value violates unique constraint" },
      },
    });

    await expect(
      TenantService.createTenant(supabase, {
        name: "Maison Solis",
        slug: "maison-solis",
        currency: "USD",
      }),
    ).rejects.toMatchObject({
      code: "CONFLICT",
    });
  });

  it("maps missing profile foreign-key/trigger guard (23503) cleanly on createTenant", async () => {
    const supabase = createMockSupabase({
      rpcResult: {
        data: null,
        error: { code: "23503", message: "User profile not found" },
      },
    });

    await expect(
      TenantService.createTenant(supabase, {
        name: "Noor & Needle",
        slug: "noor-needle",
        currency: "PKR",
      }),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
