"use server";

import { revalidatePath } from "next/cache";
import { AppError } from "@/domain/common/errors";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { CommerceService } from "@/services/commerce.service";

export type OrderStatusActionResult = { error?: string; message?: string };

export async function updateOrderStatusAction(
  slug: string,
  orderId: string,
  status: string,
): Promise<OrderStatusActionResult> {
  try {
    const { supabase, tenant } = await requireTenantContext(slug, ["owner", "admin", "merchandiser", "support"]);
    await CommerceService.updateMerchantOrderStatus(supabase, tenant.id, orderId, status);
    revalidatePath(`/dashboard/${tenant.slug}`);
    revalidatePath(`/dashboard/${tenant.slug}/orders`);
    revalidatePath(`/dashboard/${tenant.slug}/orders/${orderId}`);
    if (status === "cancelled") {
      revalidatePath(`/dashboard/${tenant.slug}/products`);
      revalidatePath(`/store/${tenant.slug}`, "layout");
    }
    return { message: "Order status updated." };
  } catch (error) {
    return { error: error instanceof AppError ? error.message : "Could not update this order." };
  }
}
