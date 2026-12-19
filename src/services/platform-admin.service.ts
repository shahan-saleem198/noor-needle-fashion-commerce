import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  adminTenantStatusMutationSchema,
  adminUuidSchema,
  DEFAULT_ADMIN_PAGE_SIZE,
} from "@/domain/admin/schemas";
import {
  configuredPlatformAuditAdapter,
  type AdminAuditOverview,
  type AdminPaginatedTenantsResult,
  type AdminPaginatedUsersResult,
  type AdminPlatformCapability,
  type AdminPlatformConfigOverview,
  type AdminPlatformOverview,
  type AdminSchemaCapabilityRow,
  type AdminSectionState,
  type AdminTenantDetail,
  type AdminTenantListItem,
  type AdminTenantListQuery,
  type AdminUserListQuery,
  type AdminUserSummary,
  type AdminUserTenantMembership,
  type PlatformAuditAdapter,
} from "@/domain/admin/types";
import { SUPPORTED_CHECKOUT_COUNTRIES } from "@/domain/commerce/countries";
import { configuredPaymentProvider, describePaymentStatus } from "@/domain/commerce/payment-provider";
import { AppError } from "@/domain/common/errors";
import { SUPPORTED_CURRENCIES } from "@/domain/tenant/schemas";
import type { PlanTier, Profile, Tenant, TenantRole, TenantStatus } from "@/domain/tenant/types";
import { publicEnvSchema } from "@/lib/env";
import { computePagination, sanitizeSearchTerm } from "@/lib/utils";
import { configuredEmailProvider, getEmailNotificationStatus } from "@/services/notifications/email-provider";
import { TenantService } from "@/services/tenant.service";

const STATUS_TRANSITION_CAPABILITY: AdminPlatformCapability = {
  supported: false,
  blockedBy: "0003",
  reason:
    "Migration 0003 restricts authenticated UPDATE grants on public.tenants to (name, custom_domain, currency, theme_config). Platform-admin suspension or reactivation requires an approved database migration/RPC.",
};

const AUDIT_CAPABILITY: AdminPlatformCapability = {
  supported: false,
  blockedBy: "audit_logs schema missing in 0001–0007",
  reason:
    "Migrations 0001–0007 do not define a platform audit log table or recording RPC. Persistent audit events remain disabled until an approved migration is applied.",
};

const ORDER_VISIBILITY_CAPABILITY: AdminPlatformCapability = {
  supported: false,
  blockedBy: "0007",
  reason:
    "Migration 0007 limits store_orders SELECT RLS policies to tenant members via is_tenant_member(). Cross-tenant platform order metrics are not readable without an approved platform-analytics RPC.",
};

interface MembershipRow {
  tenant_id: string;
  user_id: string;
  role: TenantRole;
  tenant:
    | { id: string; name: string; slug: string }
    | { id: string; name: string; slug: string }[]
    | null;
}

function unwrapSingle<T>(value: T | T[] | null): T | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }
  return value;
}

function extractSafeHostname(rawUrl: string | undefined): string | null {
  if (!rawUrl) return null;
  try {
    return new URL(rawUrl).host;
  } catch {
    return null;
  }
}

export function assertPlatformAdmin(
  profile: Pick<Profile, "is_platform_admin"> | null | undefined,
): asserts profile is Pick<Profile, "is_platform_admin"> {
  if (!profile || profile.is_platform_admin !== true) {
    throw new AppError("FORBIDDEN", "Platform administrator privileges are required");
  }
}

/**
 * Platform administration service backed strictly by the caller's cookie-bound
 * Supabase session so PostgreSQL RLS policies remain active on every query.
 * Never imports or falls back to `service_role`.
 */
export class PlatformAdminService {
  static getStatusTransitionCapability(): AdminPlatformCapability {
    return STATUS_TRANSITION_CAPABILITY;
  }

  static getAuditCapability(
    adapter: PlatformAuditAdapter | null = configuredPlatformAuditAdapter,
  ): AdminPlatformCapability {
    if (adapter) {
      return {
        supported: true,
        blockedBy: null,
        reason: `Connected audit provider: ${adapter.adapterId}`,
      };
    }
    return AUDIT_CAPABILITY;
  }

  static async requestTenantStatusTransition(
    profile: Pick<Profile, "is_platform_admin"> | null | undefined,
    rawInput: unknown,
  ): Promise<never> {
    assertPlatformAdmin(profile);

    const parsed = adminTenantStatusMutationSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new AppError(
        "VALIDATION_ERROR",
        parsed.error.issues[0]?.message ?? "Invalid tenant status request",
      );
    }

    throw new AppError("CONFLICT", STATUS_TRANSITION_CAPABILITY.reason);
  }

  static async getPlatformOverview(
    supabase: SupabaseClient,
    profile: Pick<Profile, "is_platform_admin"> | null | undefined,
  ): Promise<AdminPlatformOverview> {
    assertPlatformAdmin(profile);

    const [tenantsRes, profilesRes, membershipsRes, productsCountRes, collectionsCountRes] =
      await Promise.all([
        supabase
          .from("tenants")
          .select("id, slug, name, custom_domain, domain_verified, status, plan_tier, currency, theme_config, created_by, created_at, updated_at")
          .order("created_at", { ascending: false }),
        supabase
          .from("profiles")
          .select("id, is_platform_admin"),
        supabase
          .from("tenant_memberships")
          .select("user_id, role"),
        supabase
          .from("products")
          .select("id", { count: "exact", head: true })
          .eq("status", "active"),
        supabase
          .from("collections")
          .select("id", { count: "exact", head: true })
          .eq("status", "active"),
      ]);

    if (tenantsRes.error) {
      if (tenantsRes.error.code === "42501") {
        throw new AppError("FORBIDDEN", "Not authorized to view platform tenants");
      }
      throw new AppError("INTERNAL_ERROR", `Failed to load platform tenants: ${tenantsRes.error.message}`);
    }

    if (profilesRes.error) {
      if (profilesRes.error.code === "42501") {
        throw new AppError("FORBIDDEN", "Not authorized to view platform profiles");
      }
      throw new AppError("INTERNAL_ERROR", `Failed to load platform profiles: ${profilesRes.error.message}`);
    }

    if (membershipsRes.error) {
      if (membershipsRes.error.code === "42501") {
        throw new AppError("FORBIDDEN", "Not authorized to view tenant memberships");
      }
      throw new AppError("INTERNAL_ERROR", `Failed to load platform memberships: ${membershipsRes.error.message}`);
    }

    const tenants = (tenantsRes.data ?? []) as Tenant[];
    const profiles = (profilesRes.data ?? []) as { id: string; is_platform_admin: boolean }[];
    const memberships = (membershipsRes.data ?? []) as { user_id: string; role: TenantRole }[];

    let active = 0;
    let suspended = 0;
    let archived = 0;
    let domainVerified = 0;
    const byPlan: Record<PlanTier, number> = { starter: 0, growth: 0, enterprise: 0 };
    const currencyCounts = new Map<string, number>();

    for (const tenant of tenants) {
      if (tenant.status === "active") active += 1;
      else if (tenant.status === "suspended") suspended += 1;
      else if (tenant.status === "archived") archived += 1;

      if (tenant.domain_verified) domainVerified += 1;
      if (tenant.plan_tier in byPlan) {
        byPlan[tenant.plan_tier] += 1;
      }
      const currency = tenant.currency.toUpperCase();
      currencyCounts.set(currency, (currencyCounts.get(currency) ?? 0) + 1);
    }

    const byCurrency = Array.from(currencyCounts.entries())
      .map(([currency, count]) => ({ currency, count }))
      .sort((a, b) => b.count - a.count || a.currency.localeCompare(b.currency));

    const vendorUserIds = new Set<string>();
    const roleBreakdown: Record<TenantRole, number> = {
      owner: 0,
      admin: 0,
      merchandiser: 0,
      support: 0,
    };

    for (const membership of memberships) {
      vendorUserIds.add(membership.user_id);
      if (membership.role in roleBreakdown) {
        roleBreakdown[membership.role] += 1;
      }
    }

    let platformAdmins = 0;
    let vendorMembers = 0;
    let customerOnlyProfiles = 0;

    for (const p of profiles) {
      if (p.is_platform_admin) {
        platformAdmins += 1;
      }
      if (vendorUserIds.has(p.id)) {
        vendorMembers += 1;
      } else if (!p.is_platform_admin) {
        customerOnlyProfiles += 1;
      }
    }

    let catalogAnalytics: AdminPlatformOverview["catalogAnalytics"];
    if (productsCountRes.error || collectionsCountRes.error) {
      catalogAnalytics = {
        status: "unavailable",
        reason:
          "Catalog tables from migration 0006 are not accessible or not yet deployed in this environment.",
      };
    } else {
      catalogAnalytics = {
        status: "ready",
        data: {
          publicActiveProducts: productsCountRes.count ?? 0,
          publicActiveCollections: collectionsCountRes.count ?? 0,
          note: "Counts reflect active catalog records publicly exposed across active stores; draft and archived vendor records remain isolated per tenant under migration 0006 RLS.",
        },
      };
    }

    const orderAnalytics: AdminSectionState<never> = {
      status: "blocked",
      dependency: "0007",
      reason: ORDER_VISIBILITY_CAPABILITY.reason,
    };

    return {
      tenants: {
        total: tenants.length,
        active,
        suspended,
        archived,
        domainVerified,
        byPlan,
        byCurrency,
        recentTenants: tenants.slice(0, 6),
      },
      users: {
        totalProfiles: profiles.length,
        platformAdmins,
        vendorMembers,
        customerOnlyProfiles,
        totalMemberships: memberships.length,
        roleBreakdown,
      },
      catalogAnalytics,
      orderAnalytics,
      suspensionCapability: STATUS_TRANSITION_CAPABILITY,
      auditCapability: AUDIT_CAPABILITY,
    };
  }

  static async listTenants(
    supabase: SupabaseClient,
    profile: Pick<Profile, "is_platform_admin"> | null | undefined,
    query: AdminTenantListQuery,
  ): Promise<AdminPaginatedTenantsResult> {
    assertPlatformAdmin(profile);

    const pageSize = Math.min(Math.max(1, query.pageSize || DEFAULT_ADMIN_PAGE_SIZE), 50);
    const searchTerm = sanitizeSearchTerm(query.search);

    const buildFilteredQuery = () => {
      let builder = supabase
        .from("tenants")
        .select(
          "id, slug, name, custom_domain, domain_verified, status, plan_tier, currency, theme_config, created_by, created_at, updated_at",
          { count: "exact" },
        );

      if (query.status !== "all") {
        builder = builder.eq("status", query.status as TenantStatus);
      }
      if (query.planTier !== "all") {
        builder = builder.eq("plan_tier", query.planTier as PlanTier);
      }
      if (searchTerm) {
        builder = builder.or(
          `name.ilike.%${searchTerm}%,slug.ilike.%${searchTerm}%,custom_domain.ilike.%${searchTerm}%`,
        );
      }

      if (query.sort === "oldest") {
        builder = builder.order("created_at", { ascending: true });
      } else if (query.sort === "name_asc") {
        builder = builder.order("name", { ascending: true }).order("created_at", { ascending: false });
      } else {
        builder = builder.order("created_at", { ascending: false });
      }

      return builder;
    };

    const initialProbe = await buildFilteredQuery().range(0, 0);
    if (initialProbe.error) {
      if (initialProbe.error.code === "42501") {
        throw new AppError("FORBIDDEN", "Not authorized to list platform stores");
      }
      throw new AppError("INTERNAL_ERROR", `Failed to load stores: ${initialProbe.error.message}`);
    }

    const pagination = computePagination(initialProbe.count ?? 0, query.page, pageSize);
    if (pagination.total === 0) {
      return {
        items: [],
        total: 0,
        page: 1,
        pageSize,
        totalPages: 1,
      };
    }

    const pageRes = await buildFilteredQuery().range(pagination.from, pagination.to);
    if (pageRes.error) {
      throw new AppError("INTERNAL_ERROR", `Failed to load store page: ${pageRes.error.message}`);
    }

    const tenants = (pageRes.data ?? []) as Tenant[];
    const tenantIds = tenants.map((t) => t.id);

    const membershipCounts = new Map<string, { members: number; owners: number }>();
    if (tenantIds.length > 0) {
      const { data: membershipRows, error: membershipError } = await supabase
        .from("tenant_memberships")
        .select("tenant_id, role")
        .in("tenant_id", tenantIds);

      if (membershipError) {
        throw new AppError(
          "INTERNAL_ERROR",
          `Failed to load store membership summary: ${membershipError.message}`,
        );
      }

      for (const row of (membershipRows ?? []) as { tenant_id: string; role: TenantRole }[]) {
        const entry = membershipCounts.get(row.tenant_id) ?? { members: 0, owners: 0 };
        entry.members += 1;
        if (row.role === "owner") {
          entry.owners += 1;
        }
        membershipCounts.set(row.tenant_id, entry);
      }
    }

    const items: AdminTenantListItem[] = tenants.map((tenant) => {
      const counts = membershipCounts.get(tenant.id) ?? { members: 0, owners: 0 };
      return {
        tenant,
        memberCount: counts.members,
        ownerCount: counts.owners,
      };
    });

    return {
      items,
      total: pagination.total,
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalPages: pagination.totalPages,
    };
  }

  static async getTenantDetail(
    supabase: SupabaseClient,
    profile: Pick<Profile, "is_platform_admin"> | null | undefined,
    rawTenantId: string,
  ): Promise<AdminTenantDetail> {
    assertPlatformAdmin(profile);

    const parsedId = adminUuidSchema.safeParse(rawTenantId);
    if (!parsedId.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid store identifier");
    }
    const tenantId = parsedId.data;

    const { data: tenant, error: tenantError } = await supabase
      .from("tenants")
      .select(
        "id, slug, name, custom_domain, domain_verified, status, plan_tier, currency, theme_config, created_by, created_at, updated_at",
      )
      .eq("id", tenantId)
      .maybeSingle();

    if (tenantError) {
      if (tenantError.code === "42501") {
        throw new AppError("FORBIDDEN", "Not authorized to inspect this store");
      }
      throw new AppError("INTERNAL_ERROR", `Failed to load store details: ${tenantError.message}`);
    }
    if (!tenant) {
      throw new AppError("NOT_FOUND", "Store not found");
    }

    const [members, extendedSettings, productsRes, collectionsRes] = await Promise.all([
      TenantService.listMembers(supabase, tenantId),
      TenantService.probeExtendedSettingsAvailability(supabase, tenantId),
      supabase
        .from("products")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("status", "active"),
      supabase
        .from("collections")
        .select("id", { count: "exact", head: true })
        .eq("tenant_id", tenantId)
        .eq("status", "active"),
    ]);

    const publicCatalog: AdminTenantDetail["publicCatalog"] =
      productsRes.error || collectionsRes.error
        ? {
            status: "unavailable",
            reason: "Public catalog metrics from migration 0006 are unavailable in this environment.",
          }
        : {
            status: "ready",
            data: {
              activeProducts: productsRes.count ?? 0,
              activeCollections: collectionsRes.count ?? 0,
            },
          };

    return {
      tenant: tenant as Tenant,
      members,
      extendedSettings,
      publicCatalog,
      orderVisibility: ORDER_VISIBILITY_CAPABILITY,
      statusTransitionCapability: STATUS_TRANSITION_CAPABILITY,
    };
  }

  static async listUsers(
    supabase: SupabaseClient,
    profile: Pick<Profile, "is_platform_admin"> | null | undefined,
    query: AdminUserListQuery,
  ): Promise<AdminPaginatedUsersResult> {
    assertPlatformAdmin(profile);

    const pageSize = Math.min(Math.max(1, query.pageSize || DEFAULT_ADMIN_PAGE_SIZE), 50);
    const searchTerm = sanitizeSearchTerm(query.search);

    let verifiedVendorUserIds: string[] = [];
    if (query.classification === "vendor_member" || query.classification === "customer_only") {
      const { data: membershipIdsData, error: membershipIdsError } = await supabase
        .from("tenant_memberships")
        .select("user_id");

      if (membershipIdsError) {
        if (membershipIdsError.code === "42501") {
          throw new AppError("FORBIDDEN", "Not authorized to inspect membership classifications");
        }
        throw new AppError(
          "INTERNAL_ERROR",
          `Failed to inspect user memberships: ${membershipIdsError.message}`,
        );
      }

      const uniqueIds = new Set<string>();
      for (const row of (membershipIdsData ?? []) as { user_id: string }[]) {
        if (adminUuidSchema.safeParse(row.user_id).success) {
          uniqueIds.add(row.user_id);
        }
      }
      verifiedVendorUserIds = Array.from(uniqueIds);

      if (query.classification === "vendor_member" && verifiedVendorUserIds.length === 0) {
        return { items: [], total: 0, page: 1, pageSize, totalPages: 1 };
      }
    }

    const buildProfileQuery = () => {
      let builder = supabase
        .from("profiles")
        .select("id, email, full_name, is_platform_admin, created_at, updated_at", {
          count: "exact",
        })
        .order("created_at", { ascending: false });

      if (query.classification === "platform_admin") {
        builder = builder.eq("is_platform_admin", true);
      } else if (query.classification === "vendor_member") {
        builder = builder.in("id", verifiedVendorUserIds);
      } else if (query.classification === "customer_only") {
        builder = builder.eq("is_platform_admin", false);
        if (verifiedVendorUserIds.length > 0) {
          builder = builder.not("id", "in", `(${verifiedVendorUserIds.join(",")})`);
        }
      }

      if (searchTerm) {
        builder = builder.or(`email.ilike.%${searchTerm}%,full_name.ilike.%${searchTerm}%`);
      }

      return builder;
    };

    const initialProbe = await buildProfileQuery().range(0, 0);
    if (initialProbe.error) {
      if (initialProbe.error.code === "42501") {
        throw new AppError("FORBIDDEN", "Not authorized to list platform users");
      }
      throw new AppError("INTERNAL_ERROR", `Failed to load platform users: ${initialProbe.error.message}`);
    }

    const pagination = computePagination(initialProbe.count ?? 0, query.page, pageSize);
    if (pagination.total === 0) {
      return { items: [], total: 0, page: 1, pageSize, totalPages: 1 };
    }

    const pageRes = await buildProfileQuery().range(pagination.from, pagination.to);
    if (pageRes.error) {
      throw new AppError("INTERNAL_ERROR", `Failed to load user page: ${pageRes.error.message}`);
    }

    const profileRows = (pageRes.data ?? []) as Pick<
      Profile,
      "id" | "email" | "full_name" | "is_platform_admin" | "created_at" | "updated_at"
    >[];

    const pageUserIds = profileRows.map((p) => p.id);
    const membershipMap = new Map<string, AdminUserTenantMembership[]>();

    if (pageUserIds.length > 0) {
      const { data: userMemberships, error: membershipsError } = await supabase
        .from("tenant_memberships")
        .select("tenant_id, user_id, role, tenant:tenants(id, name, slug)")
        .in("user_id", pageUserIds);

      if (membershipsError) {
        throw new AppError(
          "INTERNAL_ERROR",
          `Failed to load user tenant memberships: ${membershipsError.message}`,
        );
      }

      for (const row of (userMemberships ?? []) as unknown as MembershipRow[]) {
        const tenant = unwrapSingle(row.tenant);
        if (!tenant) continue;
        const list = membershipMap.get(row.user_id) ?? [];
        list.push({
          tenantId: tenant.id,
          tenantName: tenant.name,
          tenantSlug: tenant.slug,
          role: row.role,
        });
        membershipMap.set(row.user_id, list);
      }
    }

    const items: AdminUserSummary[] = profileRows.map((p) => ({
      id: p.id,
      email: p.email,
      fullName: p.full_name,
      isPlatformAdmin: p.is_platform_admin,
      createdAt: p.created_at,
      updatedAt: p.updated_at,
      memberships: membershipMap.get(p.id) ?? [],
    }));

    return {
      items,
      total: pagination.total,
      page: pagination.page,
      pageSize: pagination.pageSize,
      totalPages: pagination.totalPages,
    };
  }

  static async getAuditOverview(
    profile: Pick<Profile, "is_platform_admin"> | null | undefined,
    adapter: PlatformAuditAdapter | null = configuredPlatformAuditAdapter,
  ): Promise<AdminAuditOverview> {
    assertPlatformAdmin(profile);

    if (!adapter) {
      return {
        capability: AUDIT_CAPABILITY,
        events: [],
      };
    }

    const events = await adapter.listRecentEvents(50);
    return {
      capability: PlatformAdminService.getAuditCapability(adapter),
      events,
    };
  }

  static getConfigOverview(
    profile: Pick<Profile, "is_platform_admin"> | null | undefined,
    env: Record<string, string | undefined> = process.env,
  ): AdminPlatformConfigOverview {
    assertPlatformAdmin(profile);

    const parsedPublic = publicEnvSchema.safeParse({
      NEXT_PUBLIC_APP_URL: env.NEXT_PUBLIC_APP_URL,
      NEXT_PUBLIC_ROOT_DOMAIN: env.NEXT_PUBLIC_ROOT_DOMAIN,
      NEXT_PUBLIC_SUPABASE_URL: env.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    });

    const appHost = extractSafeHostname(env.NEXT_PUBLIC_APP_URL);
    const supabaseHost = extractSafeHostname(env.NEXT_PUBLIC_SUPABASE_URL);
    const paymentStatus = describePaymentStatus("not_configured", configuredPaymentProvider);
    const emailStatus = getEmailNotificationStatus(configuredEmailProvider);

    const schemaCapabilities: AdminSchemaCapabilityRow[] = [
      {
        key: "core_tenancy",
        label: "Core Profiles, Tenants & Memberships (0001–0003)",
        status: "blocked",
        detail:
          "Hosted public-schema application tables are reported absent; other schemas and live RLS access remain unverified.",
      },
      {
        key: "store_settings",
        label: "Extended Store Settings & Branding Drafts (0004)",
        status: "read_only",
        detail:
          "Migration 0004 remains draft/unapproved; tenant details gracefully probe store_settings without creating fake records.",
      },
      {
        key: "branding_storage",
        label: "Verified Branding Storage Buckets (0005)",
        status: "blocked",
        detail:
          "Migration 0005 remains draft/unapproved; public/staging bucket upload signing stays disabled.",
      },
      {
        key: "tenant_status_control",
        label: "Platform Tenant Suspension & Plan Billing",
        status: "blocked",
        detail: STATUS_TRANSITION_CAPABILITY.reason,
      },
      {
        key: "order_analytics",
        label: "Platform-Wide Order Analytics (0007)",
        status: "blocked",
        detail: ORDER_VISIBILITY_CAPABILITY.reason,
      },
      {
        key: "audit_logs",
        label: "Persistent Platform Audit Log",
        status: "blocked",
        detail: AUDIT_CAPABILITY.reason,
      },
    ];

    return {
      environment: {
        appUrlConfigured: Boolean(env.NEXT_PUBLIC_APP_URL?.trim()) && parsedPublic.success,
        appHost,
        rootDomain: env.NEXT_PUBLIC_ROOT_DOMAIN?.trim() || null,
        supabaseUrlConfigured: Boolean(supabaseHost),
        supabaseHost,
        anonKeyConfigured: Boolean(env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()),
        serviceRoleKeyConfigured: Boolean(env.SUPABASE_SERVICE_ROLE_KEY?.trim()),
        sessionSecretConfigured: Boolean(env.SESSION_SIGNING_SECRET?.trim()),
      },
      integrations: {
        paymentProvider: {
          configured: paymentStatus.configured,
          label: paymentStatus.label,
          providerId: configuredPaymentProvider?.providerId ?? null,
        },
        emailProvider: {
          configured: emailStatus.configured,
          label: emailStatus.label,
          providerId: configuredEmailProvider?.providerId ?? null,
        },
        auditStorage: {
          configured: Boolean(configuredPlatformAuditAdapter),
          label: configuredPlatformAuditAdapter
            ? `Configured (${configuredPlatformAuditAdapter.adapterId})`
            : "Audit log storage not configured",
        },
      },
      commerceCapabilities: {
        supportedCurrencies: SUPPORTED_CURRENCIES,
        supportedCheckoutCountriesCount: SUPPORTED_CHECKOUT_COUNTRIES.length,
      },
      schemaCapabilities,
    };
  }
}
