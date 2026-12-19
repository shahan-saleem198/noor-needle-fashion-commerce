import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { uuidSchema } from "@/domain/commerce/schemas";
import { AppError } from "@/domain/common/errors";
import {
  computeCatalogOverview,
  type OverviewSectionState,
  type VendorDashboardOverview,
} from "@/domain/dashboard/overview";
import { hasAnyRole } from "@/domain/tenant/rbac";
import type { TenantRole } from "@/domain/tenant/types";
import { CatalogService } from "@/services/catalog.service";
import { CommerceService } from "@/services/commerce.service";
import { TenantService } from "@/services/tenant.service";

const ORDER_READER_ROLES: readonly TenantRole[] = ["owner", "admin", "merchandiser", "support"];

function toUnavailableState(fallbackMessage: string): OverviewSectionState<never> {
  return { status: "unavailable", message: fallbackMessage };
}

/**
 * Loads all real, tenant-scoped overview sections concurrently while isolating
 * per-module unavailability so one missing schema or query error never produces
 * fabricated zero metrics or blocks independent dashboard cards.
 */
export class DashboardOverviewService {
  static async getOverview(
    supabase: SupabaseClient,
    tenantId: string,
    role: TenantRole,
  ): Promise<VendorDashboardOverview> {
    const parsedTenantId = uuidSchema.safeParse(tenantId);
    if (!parsedTenantId.success) {
      throw new AppError("VALIDATION_ERROR", "Invalid workspace identifier");
    }
    const verifiedTenantId = parsedTenantId.data;
    const canReadOrders = hasAnyRole(role, ORDER_READER_ROLES);

    const [catalogResult, ordersResult, teamResult] = await Promise.allSettled([
      Promise.all([
        CatalogService.listProducts(supabase, verifiedTenantId),
        CatalogService.listCollections(supabase, verifiedTenantId),
      ]),
      canReadOrders ? CommerceService.getMerchantOrderOverview(supabase, verifiedTenantId) : Promise.resolve(null),
      TenantService.listMembers(supabase, verifiedTenantId),
    ]);

    const catalog: VendorDashboardOverview["catalog"] =
      catalogResult.status === "fulfilled"
        ? {
            status: "ready",
            data: computeCatalogOverview(catalogResult.value[0], catalogResult.value[1]),
          }
        : toUnavailableState("Product catalog data is currently unavailable in this environment.");

    let orders: VendorDashboardOverview["orders"];
    if (!canReadOrders) {
      orders = { status: "forbidden", message: "Your workspace role does not include order analytics." };
    } else if (ordersResult.status === "fulfilled" && ordersResult.value !== null) {
      orders = { status: "ready", data: ordersResult.value };
    } else {
      orders = toUnavailableState("Order analytics are currently unavailable in this environment.");
    }

    const team: VendorDashboardOverview["team"] =
      teamResult.status === "fulfilled"
        ? { status: "ready", data: { memberCount: teamResult.value.length } }
        : toUnavailableState("Team member count could not be loaded.");

    return { catalog, orders, team };
  }
}
