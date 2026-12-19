import type {
  PlanTier,
  Profile,
  Tenant,
  TenantMembershipWithProfile,
  TenantRole,
  TenantStatus,
} from "@/domain/tenant/types";

export const ADMIN_TENANT_SORTS = ["newest", "oldest", "name_asc"] as const;
export type AdminTenantSort = (typeof ADMIN_TENANT_SORTS)[number];

export const ADMIN_USER_CLASSIFICATIONS = [
  "all",
  "vendor_member",
  "customer_only",
  "platform_admin",
] as const;
export type AdminUserClassification = (typeof ADMIN_USER_CLASSIFICATIONS)[number];

export type AdminTenantFilterStatus = "all" | TenantStatus;
export type AdminTenantFilterPlan = "all" | PlanTier;

export interface AdminTenantListQuery {
  search: string;
  status: AdminTenantFilterStatus;
  planTier: AdminTenantFilterPlan;
  sort: AdminTenantSort;
  page: number;
  pageSize: number;
}

export interface AdminUserListQuery {
  search: string;
  classification: AdminUserClassification;
  page: number;
  pageSize: number;
}

export type AdminSectionState<T> =
  | { status: "ready"; data: T }
  | { status: "blocked"; reason: string; dependency: string }
  | { status: "unavailable"; reason: string };

export interface AdminPlatformCapability {
  supported: boolean;
  reason: string;
  blockedBy: string | null;
}

export interface AdminTenantListItem {
  tenant: Tenant;
  memberCount: number;
  ownerCount: number;
}

export interface AdminPaginatedTenantsResult {
  items: AdminTenantListItem[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminTenantDetail {
  tenant: Tenant;
  members: TenantMembershipWithProfile[];
  extendedSettings:
    | { available: true; record: Record<string, unknown> | null }
    | { available: false; blockedBy: "0004" };
  publicCatalog: AdminSectionState<{
    activeProducts: number;
    activeCollections: number;
  }>;
  orderVisibility: AdminPlatformCapability;
  statusTransitionCapability: AdminPlatformCapability;
}

export interface AdminUserTenantMembership {
  tenantId: string;
  tenantName: string;
  tenantSlug: string;
  role: TenantRole;
}

export interface AdminUserSummary {
  id: string;
  email: string;
  fullName: string | null;
  isPlatformAdmin: boolean;
  createdAt: string;
  updatedAt: string;
  memberships: AdminUserTenantMembership[];
}

export interface AdminPaginatedUsersResult {
  items: AdminUserSummary[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface AdminPlatformOverview {
  tenants: {
    total: number;
    active: number;
    suspended: number;
    archived: number;
    domainVerified: number;
    byPlan: Record<PlanTier, number>;
    byCurrency: { currency: string; count: number }[];
    recentTenants: Tenant[];
  };
  users: {
    totalProfiles: number;
    platformAdmins: number;
    vendorMembers: number;
    customerOnlyProfiles: number;
    totalMemberships: number;
    roleBreakdown: Record<TenantRole, number>;
  };
  catalogAnalytics: AdminSectionState<{
    publicActiveProducts: number;
    publicActiveCollections: number;
    note: string;
  }>;
  orderAnalytics: AdminSectionState<never>;
  suspensionCapability: AdminPlatformCapability;
  auditCapability: AdminPlatformCapability;
}

export interface PlatformAuditRecord {
  id: string;
  actorProfileId: string;
  action: string;
  targetType: "tenant" | "profile" | "system";
  targetId: string | null;
  createdAt: string;
  metadata: Record<string, unknown>;
}

/**
 * Contract for future database-backed platform audit logging.
 * Intentionally unconfigured (`null`) until an approved migration adds a persistent table.
 */
export interface PlatformAuditAdapter {
  readonly adapterId: string;
  listRecentEvents(limit: number): Promise<PlatformAuditRecord[]>;
}

export const configuredPlatformAuditAdapter: PlatformAuditAdapter | null = null;

export interface AdminAuditOverview {
  capability: AdminPlatformCapability;
  events: PlatformAuditRecord[];
}

export interface AdminSchemaCapabilityRow {
  key: string;
  label: string;
  status: "available" | "blocked" | "read_only";
  detail: string;
}

export interface AdminPlatformConfigOverview {
  environment: {
    appUrlConfigured: boolean;
    appHost: string | null;
    rootDomain: string | null;
    supabaseUrlConfigured: boolean;
    supabaseHost: string | null;
    anonKeyConfigured: boolean;
    serviceRoleKeyConfigured: boolean;
    sessionSecretConfigured: boolean;
  };
  integrations: {
    paymentProvider: { configured: boolean; label: string; providerId: string | null };
    emailProvider: { configured: boolean; label: string; providerId: string | null };
    auditStorage: { configured: boolean; label: string };
  };
  commerceCapabilities: {
    supportedCurrencies: readonly string[];
    supportedCheckoutCountriesCount: number;
  };
  schemaCapabilities: AdminSchemaCapabilityRow[];
}

export function isPlatformAdminProfile(
  profile: Pick<Profile, "is_platform_admin"> | null | undefined,
): boolean {
  return profile?.is_platform_admin === true;
}
