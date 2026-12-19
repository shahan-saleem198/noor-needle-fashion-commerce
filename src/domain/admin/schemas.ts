import { z } from "zod";
import { PLAN_TIERS, TENANT_STATUSES } from "@/domain/tenant/types";
import {
  ADMIN_TENANT_SORTS,
  ADMIN_USER_CLASSIFICATIONS,
  type AdminTenantListQuery,
  type AdminUserListQuery,
} from "./types";

export const DEFAULT_ADMIN_PAGE_SIZE = 20;

export const adminUuidSchema = z.string().uuid("Invalid platform record identifier");

export const adminTenantQuerySchema = z.object({
  search: z.string().trim().max(100).default(""),
  status: z.enum(["all", ...TENANT_STATUSES]).default("all"),
  planTier: z.enum(["all", ...PLAN_TIERS]).default("all"),
  sort: z.enum(ADMIN_TENANT_SORTS).default("newest"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(DEFAULT_ADMIN_PAGE_SIZE),
});

export const adminUserQuerySchema = z.object({
  search: z.string().trim().max(100).default(""),
  classification: z.enum(ADMIN_USER_CLASSIFICATIONS).default("all"),
  page: z.coerce.number().int().min(1).max(1000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(DEFAULT_ADMIN_PAGE_SIZE),
});

export const adminTenantStatusMutationSchema = z.object({
  tenantId: adminUuidSchema,
  nextStatus: z.enum(TENANT_STATUSES),
});

function pickFirstQueryValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }
  return value;
}

export function parseAdminTenantQuery(
  raw: Record<string, string | string[] | undefined>,
): AdminTenantListQuery {
  const parsed = adminTenantQuerySchema.safeParse({
    search: pickFirstQueryValue(raw.search),
    status: pickFirstQueryValue(raw.status),
    planTier: pickFirstQueryValue(raw.planTier),
    sort: pickFirstQueryValue(raw.sort),
    page: pickFirstQueryValue(raw.page),
    pageSize: pickFirstQueryValue(raw.pageSize),
  });

  if (parsed.success) {
    return parsed.data;
  }

  return {
    search: "",
    status: "all",
    planTier: "all",
    sort: "newest",
    page: 1,
    pageSize: DEFAULT_ADMIN_PAGE_SIZE,
  };
}

export function parseAdminUserQuery(
  raw: Record<string, string | string[] | undefined>,
): AdminUserListQuery {
  const parsed = adminUserQuerySchema.safeParse({
    search: pickFirstQueryValue(raw.search),
    classification: pickFirstQueryValue(raw.classification),
    page: pickFirstQueryValue(raw.page),
    pageSize: pickFirstQueryValue(raw.pageSize),
  });

  if (parsed.success) {
    return parsed.data;
  }

  return {
    search: "",
    classification: "all",
    page: 1,
    pageSize: DEFAULT_ADMIN_PAGE_SIZE,
  };
}
