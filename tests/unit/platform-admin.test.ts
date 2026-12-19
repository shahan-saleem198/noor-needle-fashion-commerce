import fs from "node:fs";
import path from "node:path";
import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { parseAdminTenantQuery, parseAdminUserQuery } from "@/domain/admin/schemas";
import { isPlatformAdminProfile } from "@/domain/admin/types";

const { mockGetUser, mockGetMyProfile, mockListMembers, mockProbeSettings } = vi.hoisted(() => ({
  mockGetUser: vi.fn(),
  mockGetMyProfile: vi.fn(),
  mockListMembers: vi.fn(),
  mockProbeSettings: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createServerSupabaseClient: async () => ({
    auth: {
      getUser: mockGetUser,
    },
  }),
}));

vi.mock("@/services/profile.service", () => ({
  ProfileService: {
    getMyProfile: mockGetMyProfile,
  },
}));

vi.mock("@/services/tenant.service", () => ({
  TenantService: {
    listMembers: mockListMembers,
    probeExtendedSettingsAvailability: mockProbeSettings,
  },
}));

import { requirePlatformAdmin } from "@/lib/auth/tenant-context";
import { assertPlatformAdmin, PlatformAdminService } from "@/services/platform-admin.service";

const ADMIN_PROFILE = {
  id: "11111111-1111-4111-8111-111111111111",
  email: "superadmin@shahcart.test",
  full_name: "Platform Root",
  avatar_url: null,
  is_platform_admin: true,
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
};

const NON_ADMIN_PROFILE = {
  ...ADMIN_PROFILE,
  id: "22222222-2222-4222-8222-222222222222",
  email: "store.owner@brand.test",
  full_name: "Tenant Owner Only",
  is_platform_admin: false,
};

function createChainQuery(result: unknown) {
  const chain: Record<string, unknown> = {
    select: () => chain,
    eq: () => chain,
    in: () => chain,
    not: () => chain,
    or: () => chain,
    order: () => chain,
    range: () => Promise.resolve(result),
    maybeSingle: () => Promise.resolve(result),
    then: (resolve: (val: unknown) => void, reject?: (err: unknown) => void) =>
      Promise.resolve(result).then(resolve, reject),
  };
  return chain;
}

describe("Milestone 7: Platform Super Admin security and service layer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("Server authorization guard (requirePlatformAdmin)", () => {
    it("rejects unauthenticated requests with UNAUTHORIZED", async () => {
      mockGetUser.mockResolvedValueOnce({ data: { user: null }, error: null });

      await expect(requirePlatformAdmin()).rejects.toMatchObject({
        code: "UNAUTHORIZED",
      });
    });

    it("rejects ordinary users and tenant owners without is_platform_admin = true", async () => {
      mockGetUser.mockResolvedValueOnce({
        data: { user: { id: NON_ADMIN_PROFILE.id, email: NON_ADMIN_PROFILE.email } },
        error: null,
      });
      mockGetMyProfile.mockResolvedValueOnce(NON_ADMIN_PROFILE);

      await expect(requirePlatformAdmin()).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
    });

    it("allows authenticated users whose database profile verifies is_platform_admin = true", async () => {
      mockGetUser.mockResolvedValueOnce({
        data: { user: { id: ADMIN_PROFILE.id, email: ADMIN_PROFILE.email } },
        error: null,
      });
      mockGetMyProfile.mockResolvedValueOnce(ADMIN_PROFILE);

      const context = await requirePlatformAdmin();
      expect(context.user.id).toBe(ADMIN_PROFILE.id);
      expect(context.profile.is_platform_admin).toBe(true);
    });

    it("enforces fail-closed profile helper checks", () => {
      expect(isPlatformAdminProfile(null)).toBe(false);
      expect(isPlatformAdminProfile(undefined)).toBe(false);
      expect(isPlatformAdminProfile({ is_platform_admin: false })).toBe(false);
      expect(isPlatformAdminProfile({ is_platform_admin: true })).toBe(true);
      expect(() => assertPlatformAdmin({ is_platform_admin: false })).toThrowError(
        "Platform administrator privileges are required",
      );
    });
  });

  describe("Query parsing and input validation", () => {
    it("falls back safely when query parameters contain invalid values", () => {
      expect(
        parseAdminTenantQuery({
          search: ["no", "duplicate"],
          status: "hacked_status",
          planTier: "unlimited",
          sort: "drop_table",
          page: "-10",
          pageSize: "5000",
        }),
      ).toEqual({
        search: "",
        status: "all",
        planTier: "all",
        sort: "newest",
        page: 1,
        pageSize: 20,
      });

      expect(
        parseAdminUserQuery({
          classification: "super_root",
          page: "0",
        }),
      ).toEqual({
        search: "",
        classification: "all",
        page: 1,
        pageSize: 20,
      });
    });

    it("rejects forged tenant status mutation for non-admins and blocks unsupported mutations for admins", async () => {
      await expect(
        PlatformAdminService.requestTenantStatusTransition(NON_ADMIN_PROFILE, {
          tenantId: "33333333-3333-4333-8333-333333333333",
          nextStatus: "suspended",
        }),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });

      await expect(
        PlatformAdminService.requestTenantStatusTransition(ADMIN_PROFILE, {
          tenantId: "not-a-uuid",
          nextStatus: "suspended",
        }),
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

      await expect(
        PlatformAdminService.requestTenantStatusTransition(ADMIN_PROFILE, {
          tenantId: "33333333-3333-4333-8333-333333333333",
          nextStatus: "suspended",
        }),
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });
  });

  describe("Platform telemetry, audit boundary, and secret redaction", () => {
    it("computes real overview metrics and isolates unavailable 0006/0007 catalog & order tables", async () => {
      const mockSupabase = {
        from: (table: string) => {
          if (table === "tenants") {
            return createChainQuery({
              data: [
                {
                  id: "t-1",
                  slug: "noor-needle",
                  name: "Noor & Needle",
                  custom_domain: "noorandneedle.pk",
                  domain_verified: true,
                  status: "active",
                  plan_tier: "growth",
                  currency: "PKR",
                  theme_config: {},
                  created_by: "u-1",
                  created_at: "2026-12-01T00:00:00Z",
                  updated_at: "2026-12-01T00:00:00Z",
                },
                {
                  id: "t-2",
                  slug: "atelier-archived",
                  name: "Atelier Archived",
                  custom_domain: null,
                  domain_verified: false,
                  status: "archived",
                  plan_tier: "starter",
                  currency: "USD",
                  theme_config: {},
                  created_by: "u-1",
                  created_at: "2026-12-02T00:00:00Z",
                  updated_at: "2026-12-02T00:00:00Z",
                },
              ],
              error: null,
            });
          }
          if (table === "profiles") {
            return createChainQuery({
              data: [
                { id: "u-admin", is_platform_admin: true },
                { id: "u-vendor", is_platform_admin: false },
                { id: "u-customer", is_platform_admin: false },
              ],
              error: null,
            });
          }
          if (table === "tenant_memberships") {
            return createChainQuery({
              data: [
                { user_id: "u-vendor", role: "owner" },
                { user_id: "u-vendor", role: "admin" },
              ],
              error: null,
            });
          }
          // Simulate migration 0006 unavailable
          return createChainQuery({ count: null, error: { message: "relation does not exist" } });
        },
      } as unknown as SupabaseClient;

      const overview = await PlatformAdminService.getPlatformOverview(mockSupabase, ADMIN_PROFILE);

      expect(overview.tenants.total).toBe(2);
      expect(overview.tenants.active).toBe(1);
      expect(overview.tenants.archived).toBe(1);
      expect(overview.tenants.domainVerified).toBe(1);
      expect(overview.tenants.byPlan).toEqual({ starter: 1, growth: 1, enterprise: 0 });
      expect(overview.users.totalProfiles).toBe(3);
      expect(overview.users.platformAdmins).toBe(1);
      expect(overview.users.vendorMembers).toBe(1);
      expect(overview.users.customerOnlyProfiles).toBe(1);
      expect(overview.catalogAnalytics.status).toBe("unavailable");
      expect(overview.orderAnalytics.status).toBe("blocked");
      expect(overview.suspensionCapability.supported).toBe(false);
      expect(overview.auditCapability.supported).toBe(false);
    });

    it("never exposes secret environment keys in configuration overview and blocks non-admins", () => {
      const dummyServiceKey = "sb_secret_DO_NOT_LEAK_THIS_SERVICE_KEY";
      const dummyAnonKey = "sb_publishable_DO_NOT_LEAK_ANON_KEY";
      const dummySessionSecret = "super_long_session_secret_value_at_least_32_bytes";

      expect(() => PlatformAdminService.getConfigOverview(NON_ADMIN_PROFILE, {})).toThrowError(
        "Platform administrator privileges are required",
      );

      const overview = PlatformAdminService.getConfigOverview(ADMIN_PROFILE, {
        NEXT_PUBLIC_APP_URL: "https://app.shahcart.example/callback?ignored=1",
        NEXT_PUBLIC_ROOT_DOMAIN: "shahcart.example",
        NEXT_PUBLIC_SUPABASE_URL: "https://projref.supabase.co",
        NEXT_PUBLIC_SUPABASE_ANON_KEY: dummyAnonKey,
        SUPABASE_SERVICE_ROLE_KEY: dummyServiceKey,
        SESSION_SIGNING_SECRET: dummySessionSecret,
      });

      const serialized = JSON.stringify(overview);
      expect(serialized).not.toContain(dummyServiceKey);
      expect(serialized).not.toContain(dummyAnonKey);
      expect(serialized).not.toContain(dummySessionSecret);
      expect(overview.environment.appHost).toBe("app.shahcart.example");
      expect(overview.environment.supabaseHost).toBe("projref.supabase.co");
      expect(overview.environment.serviceRoleKeyConfigured).toBe(true);
      expect(overview.integrations.paymentProvider.configured).toBe(false);
      expect(overview.integrations.emailProvider.configured).toBe(false);
      expect(overview.integrations.auditStorage.configured).toBe(false);
      expect(overview.schemaCapabilities.find(({ key }) => key === "core_tenancy")).toMatchObject({
        status: "blocked",
      });
      expect(
        overview.schemaCapabilities.find(({ key }) => key === "core_tenancy")?.detail,
      ).toContain("other schemas and live RLS access remain unverified");
    });

    it("returns an honest empty unavailable audit view without fabricated records", async () => {
      await expect(PlatformAdminService.getAuditOverview(NON_ADMIN_PROFILE)).rejects.toMatchObject({
        code: "FORBIDDEN",
      });

      const audit = await PlatformAdminService.getAuditOverview(ADMIN_PROFILE);
      expect(audit.capability.supported).toBe(false);
      expect(audit.events).toEqual([]);
    });

    it("lists tenants and users with pagination and validates tenant detail IDs", async () => {
      const mockTenants = [
        {
          id: "33333333-3333-4333-8333-333333333333",
          slug: "noor-needle",
          name: "Noor & Needle",
          custom_domain: null,
          domain_verified: false,
          status: "active",
          plan_tier: "growth",
          currency: "PKR",
          theme_config: {},
          created_by: "44444444-4444-4444-8444-444444444444",
          created_at: "2026-12-01T00:00:00Z",
          updated_at: "2026-12-01T00:00:00Z",
        },
      ];

      const mockSupabase = {
        from: (table: string) => {
          if (table === "tenants") {
            return createChainQuery({ data: mockTenants, count: 1, error: null });
          }
          if (table === "tenant_memberships") {
            return createChainQuery({
              data: [
                {
                  tenant_id: "33333333-3333-4333-8333-333333333333",
                  user_id: "44444444-4444-4444-8444-444444444444",
                  role: "owner",
                  tenant: {
                    id: "33333333-3333-4333-8333-333333333333",
                    name: "Noor & Needle",
                    slug: "noor-needle",
                  },
                },
              ],
              error: null,
            });
          }
          if (table === "profiles") {
            return createChainQuery({
              data: [
                {
                  id: "44444444-4444-4444-8444-444444444444",
                  email: "owner@noor.pk",
                  full_name: "Noor Owner",
                  is_platform_admin: false,
                  created_at: "2026-12-01T00:00:00Z",
                  updated_at: "2026-12-01T00:00:00Z",
                },
              ],
              count: 1,
              error: null,
            });
          }
          return createChainQuery({ count: 0, error: null });
        },
      } as unknown as SupabaseClient;

      const tenantList = await PlatformAdminService.listTenants(mockSupabase, ADMIN_PROFILE, {
        search: "noor",
        status: "active",
        planTier: "all",
        sort: "newest",
        page: 1,
        pageSize: 20,
      });
      expect(tenantList.total).toBe(1);
      expect(tenantList.items[0]?.memberCount).toBe(1);
      expect(tenantList.items[0]?.ownerCount).toBe(1);

      const userList = await PlatformAdminService.listUsers(mockSupabase, ADMIN_PROFILE, {
        search: "owner",
        classification: "vendor_member",
        page: 1,
        pageSize: 20,
      });
      expect(userList.total).toBe(1);
      expect(userList.items[0]?.memberships[0]?.tenantSlug).toBe("noor-needle");

      await expect(
        PlatformAdminService.getTenantDetail(mockSupabase, ADMIN_PROFILE, "bad-uuid"),
      ).rejects.toMatchObject({ code: "VALIDATION_ERROR" });

      await expect(
        PlatformAdminService.getTenantDetail(
          mockSupabase,
          NON_ADMIN_PROFILE,
          "33333333-3333-4333-8333-333333333333",
        ),
      ).rejects.toMatchObject({ code: "FORBIDDEN" });
    });

    it("keeps service-role admin client out of PlatformAdminService and protects /admin in middleware", () => {
      const serviceSource = fs.readFileSync(
        path.resolve("src/services/platform-admin.service.ts"),
        "utf8",
      );
      expect(serviceSource).not.toContain("createAdminSupabaseClient");
      expect(serviceSource).not.toContain("@/lib/supabase/admin");

      const middlewareSource = fs.readFileSync(
        path.resolve("src/lib/supabase/middleware.ts"),
        "utf8",
      );
      expect(middlewareSource).toContain('"/admin"');
    });
  });
});
