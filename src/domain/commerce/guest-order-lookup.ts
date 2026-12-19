import { orderNumberSchema } from "@/domain/commerce/schemas";
import { tenantSlugSchema } from "@/domain/tenant/schemas";

export type GuestOrderLookupField = "storeSlug" | "orderNumber";
export type GuestOrderLookupErrors = Partial<Record<GuestOrderLookupField, string>>;

export function validateGuestOrderLookup(storeSlugInput: string, orderNumberInput: string): {
  valid: boolean;
  errors: GuestOrderLookupErrors;
  storeSlug?: string;
  orderNumber?: string;
} {
  const storeSlug = tenantSlugSchema.safeParse(storeSlugInput);
  const orderNumber = orderNumberSchema.safeParse(orderNumberInput.trim().toUpperCase());
  const errors: GuestOrderLookupErrors = {};

  if (!storeSlug.success) errors.storeSlug = storeSlug.error.issues[0]?.message ?? "Enter a valid store slug.";
  if (!orderNumber.success) {
    errors.orderNumber = orderNumber.error.issues[0]?.message ?? "Enter a valid order reference.";
  }

  return {
    valid: storeSlug.success && orderNumber.success,
    errors,
    storeSlug: storeSlug.success ? storeSlug.data : undefined,
    orderNumber: orderNumber.success ? orderNumber.data : undefined,
  };
}
