import { checkoutInputSchema, type CheckoutInput } from "@/domain/commerce/schemas";

export type CheckoutFieldName = keyof CheckoutInput;
export type CheckoutFieldErrors = Partial<Record<CheckoutFieldName, string>>;

const CHECKOUT_FIELD_NAMES = new Set<CheckoutFieldName>([
  "customer_name",
  "customer_phone",
  "customer_email",
  "address_line1",
  "address_line2",
  "city",
  "region",
  "postal_code",
  "country_code",
]);

export function validateCheckoutFields(input: unknown): {
  valid: boolean;
  errors: CheckoutFieldErrors;
} {
  const parsed = checkoutInputSchema.safeParse(input);
  if (parsed.success) return { valid: true, errors: {} };

  const errors: CheckoutFieldErrors = {};
  for (const issue of parsed.error.issues) {
    const field = issue.path[0];
    if (typeof field === "string" && CHECKOUT_FIELD_NAMES.has(field as CheckoutFieldName)) {
      const fieldName = field as CheckoutFieldName;
      errors[fieldName] ??= issue.message;
    }
  }

  return { valid: false, errors };
}
