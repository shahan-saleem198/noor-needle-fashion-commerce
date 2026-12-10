export const TENANT_ROLES = ["owner", "admin", "merchandiser", "support"] as const;
export type TenantRole = (typeof TENANT_ROLES)[number];

export const TENANT_STATUSES = ["active", "suspended", "archived"] as const;
export type TenantStatus = (typeof TENANT_STATUSES)[number];

export const PLAN_TIERS = ["starter", "growth", "enterprise"] as const;
export type PlanTier = (typeof PLAN_TIERS)[number];

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  is_platform_admin: boolean;
  created_at: string;
  updated_at: string;
}

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  custom_domain: string | null;
  domain_verified: boolean;
  status: TenantStatus;
  plan_tier: PlanTier;
  currency: string;
  theme_config: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface TenantMembership {
  id: string;
  tenant_id: string;
  user_id: string;
  role: TenantRole;
  invited_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface TenantMembershipWithProfile extends TenantMembership {
  profile: Pick<Profile, "id" | "email" | "full_name" | "avatar_url">;
}

export interface TenantSummary {
  tenant: Tenant;
  role: TenantRole;
}
