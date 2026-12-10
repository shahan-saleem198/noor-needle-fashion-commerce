import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { TenantService } from "@/services/tenant.service";

interface StoreRecord {
  id: string;
  slug: string;
  name: string;
  custom_domain: string | null;
  domain_verified: boolean;
  status: "active" | "suspended" | "archived";
  plan_tier: "starter" | "growth" | "enterprise";
  currency: string;
  theme_config: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

interface MembershipRecord {
  id: string;
  tenant_id: string;
  user_id: string;
  role: "owner" | "admin" | "merchandiser" | "support";
  invited_by: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * In-memory RLS-simulating Supabase client for deterministic integration testing
 * of cross-tenant isolation, RBAC enforcement, and last-owner safeguards.
 */
function createRlsSimulatedClient(
  db: { tenants: StoreRecord[]; memberships: MembershipRecord[] },
  actorUserId: string | null,
): SupabaseClient {
  const isMember = (tenantId: string, roles?: string[]) =>
    db.memberships.some(
      (m) =>
        m.tenant_id === tenantId &&
        m.user_id === actorUserId &&
        (!roles || roles.includes(m.role)),
    );

  return {
    auth: {
      getUser: async () => ({
        data: { user: actorUserId ? { id: actorUserId, email: `${actorUserId}@test.local` } : null },
        error: null,
      }),
    },
    rpc: async (fn: string, params: Record<string, unknown>) => {
      if (!actorUserId) {
        return { data: null, error: { code: "42501", message: "Authentication required" } };
      }
      if (fn === "create_tenant_with_owner") {
        const slug = String(params.p_slug);
        if (db.tenants.some((t) => t.slug === slug)) {
          return { data: null, error: { code: "23505", message: "duplicate slug" } };
        }
        const now = new Date().toISOString();
        const tenant: StoreRecord = {
          id: `tenant-${db.tenants.length + 1}`,
          slug,
          name: String(params.p_name),
          custom_domain: null,
          domain_verified: false,
          status: "active",
          plan_tier: "starter",
          currency: String(params.p_currency ?? "USD"),
          theme_config: {},
          created_by: actorUserId,
          created_at: now,
          updated_at: now,
        };
        db.tenants.push(tenant);
        db.memberships.push({
          id: `mem-${db.memberships.length + 1}`,
          tenant_id: tenant.id,
          user_id: actorUserId,
          role: "owner",
          invited_by: actorUserId,
          created_at: now,
          updated_at: now,
        });
        return { data: tenant, error: null };
      }
      if (fn === "add_tenant_member_by_email") {
        const tenantId = String(params.p_tenant_id);
        const role = String(params.p_role) as MembershipRecord["role"];
        if (!isMember(tenantId, ["owner", "admin"])) {
          return { data: null, error: { code: "42501", message: "Forbidden" } };
        }
        if (role === "owner" && !isMember(tenantId, ["owner"])) {
          return { data: null, error: { code: "42501", message: "Only owner can assign owner" } };
        }
        const email = String(params.p_email);
        const targetUserId = email.split("@")[0]!;
        const now = new Date().toISOString();
        const membership: MembershipRecord = {
          id: `mem-${db.memberships.length + 1}`,
          tenant_id: tenantId,
          user_id: targetUserId,
          role,
          invited_by: actorUserId,
          created_at: now,
          updated_at: now,
        };
        db.memberships.push(membership);
        return { data: membership, error: null };
      }
      return { data: null, error: { message: `Unknown RPC ${fn}` } };
    },
    from: (table: string) => {
      const filters: Record<string, unknown> = {};
      let op: "select" | "update" | "delete" = "select";
      let updatePayload: Partial<MembershipRecord> = {};

      const execute = () => {
        if (table === "tenants") {
          const visible = db.tenants.filter((t) => isMember(t.id));
          const matched = visible.filter((t) =>
            Object.entries(filters).every(([k, v]) => t[k as keyof StoreRecord] === v),
          );
          return matched;
        }
        if (table === "tenant_memberships") {
          const visible = db.memberships.filter((m) => isMember(m.tenant_id));
          const matched = visible.filter((m) =>
            Object.entries(filters).every(([k, v]) => m[k as keyof MembershipRecord] === v),
          );
          if (op === "update") {
            for (const row of matched) {
              if (!isMember(row.tenant_id, ["owner", "admin"])) continue;
              if (row.role === "owner" && !isMember(row.tenant_id, ["owner"])) continue;
              if (row.role === "owner" && updatePayload.role && updatePayload.role !== "owner") {
                const otherOwners = db.memberships.filter(
                  (m) => m.tenant_id === row.tenant_id && m.role === "owner" && m.id !== row.id,
                );
                if (otherOwners.length === 0) {
                  return { error: { code: "23514", message: "Last owner protected" } };
                }
              }
              Object.assign(row, updatePayload);
            }
            return { data: matched[0] ?? null, error: null };
          }
          if (op === "delete") {
            for (const row of matched) {
              if (row.role === "owner") {
                const otherOwners = db.memberships.filter(
                  (m) => m.tenant_id === row.tenant_id && m.role === "owner" && m.id !== row.id,
                );
                if (otherOwners.length === 0) {
                  return { error: { code: "23514", message: "Last owner protected" } };
                }
              }
              const idx = db.memberships.indexOf(row);
              if (idx >= 0) db.memberships.splice(idx, 1);
            }
            return { error: null };
          }
          return matched;
        }
        return [];
      };

      const chain = {
        select: () => chain,
        update: (payload: Partial<MembershipRecord>) => {
          op = "update";
          updatePayload = payload;
          return chain;
        },
        delete: () => {
          op = "delete";
          return chain;
        },
        eq: (k: string, v: unknown) => {
          filters[k] = v;
          return chain;
        },
        order: () => chain,
        maybeSingle: async () => {
          const rows = execute() as unknown[];
          return { data: rows[0] ?? null, error: null };
        },
        single: async () => {
          const res = execute() as { data?: unknown; error?: unknown } | unknown[];
          if (Array.isArray(res)) {
            return { data: res[0] ?? null, error: null };
          }
          return res;
        },
        then: (resolve: (val: unknown) => void) => {
          const res = execute();
          if (Array.isArray(res)) {
            resolve({ data: res, error: null });
          } else {
            resolve(res);
          }
        },
      };
      return chain;
    },
  } as unknown as SupabaseClient;
}

vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: null }, error: null }),
    },
  }),
}));

import { updateSession } from "@/lib/supabase/middleware";

describe("Auth, Onboarding & Multi-Tenant Isolation Integration Flow", () => {
  it("isolates Tenant A and Tenant B across services, RBAC, and middleware", async () => {
    const db = { tenants: [] as StoreRecord[], memberships: [] as MembershipRecord[] };
    const clientA = createRlsSimulatedClient(db, "user-a");
    const clientB = createRlsSimulatedClient(db, "user-b");
    const clientC = createRlsSimulatedClient(db, "user-c");

    const tenantA = await TenantService.createTenant(clientA, {
      name: "Atelier Alpha",
      slug: "atelier-alpha",
      currency: "USD",
    });
    const tenantB = await TenantService.createTenant(clientB, {
      name: "Atelier Beta",
      slug: "atelier-beta",
      currency: "EUR",
    });

    // Negative cross-tenant verification: User A cannot resolve Tenant B
    await expect(
      TenantService.getTenantBySlugForUser(clientA, tenantB.slug, "user-a"),
    ).rejects.toMatchObject({
      code: "NOT_FOUND",
    });

    // Owner A adds User C as admin
    const membershipC = await TenantService.addMemberByEmail(clientA, tenantA.id, "owner", {
      email: "user-c@test.local",
      role: "admin",
    });
    expect(membershipC.role).toBe("admin");

    // Admin C cannot assign owner or remove Owner A
    await expect(
      TenantService.addMemberByEmail(clientC, tenantA.id, "admin", {
        email: "user-b@test.local",
        role: "owner",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    const ownerAMembership = db.memberships.find(
      (m) => m.tenant_id === tenantA.id && m.user_id === "user-a",
    )!;
    await expect(
      TenantService.removeMember(clientC, tenantA.id, "admin", ownerAMembership.id),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });

    // Last owner A cannot remove self
    await expect(
      TenantService.removeMember(clientA, tenantA.id, "owner", ownerAMembership.id),
    ).rejects.toMatchObject({ code: "CONFLICT" });

    // Unauthenticated request to protected dashboard redirects to /login even with spoofed headers
    process.env.NEXT_PUBLIC_APP_URL = "http://localhost:3000";
    process.env.NEXT_PUBLIC_ROOT_DOMAIN = "localhost:3000";
    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon-key";

    const unauthReq = new NextRequest("http://localhost:3000/dashboard/atelier-beta", {
      headers: { "x-tenant-id": tenantB.id },
    });
    const redirectRes = await updateSession(unauthReq);
    expect(redirectRes.status).toBe(307);
    expect(redirectRes.headers.get("location")).toContain("/login?redirectTo=%2Fdashboard%2Fatelier-beta");
  });
});
