import { describe, expect, it, vi } from "vitest";
import { AppError } from "@/domain/common/errors";

const mockGetUser = vi.fn();
const mockFrom = vi.fn();

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: {
      getUser: mockGetUser,
    },
    from: mockFrom,
  }),
}));

import { requireAuthenticatedUser, requireTenantContext } from "@/lib/auth/tenant-context";

describe("Server-side TenantContext verification", () => {
  it("rejects unauthenticated requests", async () => {
    mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null });
    await expect(requireAuthenticatedUser()).rejects.toMatchObject({
      code: "UNAUTHORIZED",
    });
  });

  it("rejects access when user is not a member of the requested tenant slug", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: "user-a", email: "a@brand.com" } },
      error: null,
    });

    // Simulate RLS returning null for Tenant B
    const maybeSingle = vi.fn().mockResolvedValue({ data: null, error: null });
    mockFrom.mockReturnValueOnce({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({ maybeSingle }),
      }),
    });

    await expect(requireTenantContext("tenant-b")).rejects.toMatchObject({
      code: "NOT_FOUND",
    });
  });

  it("rejects access when member lacks required role", async () => {
    mockGetUser.mockResolvedValueOnce({
      data: { user: { id: "user-support", email: "support@brand.com" } },
      error: null,
    });

    const tenantMaybeSingle = vi.fn().mockResolvedValue({
      data: { id: "tenant-a", slug: "tenant-a", name: "Tenant A" },
      error: null,
    });
    const membershipMaybeSingle = vi.fn().mockResolvedValue({
      data: { role: "support" },
      error: null,
    });

    mockFrom
      .mockReturnValueOnce({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({ maybeSingle: tenantMaybeSingle }),
        }),
      })
      .mockReturnValueOnce({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({ maybeSingle: membershipMaybeSingle }),
          }),
        }),
      });

    await expect(
      requireTenantContext("tenant-a", ["owner", "admin"]),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
