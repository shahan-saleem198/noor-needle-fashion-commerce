import { describe, expect, it } from "vitest";
import { validateGuestOrderLookup } from "@/domain/commerce/guest-order-lookup";

describe("guest order lookup validation", () => {
  it("normalizes the entered store slug and order reference for the existing receipt route", () => {
    expect(validateGuestOrderLookup(" NOOR-NEEDLE ", "af-0123456789abcdef")).toEqual({
      valid: true,
      errors: {},
      storeSlug: "noor-needle",
      orderNumber: "AF-0123456789ABCDEF",
    });
  });

  it("reports invalid and reserved store slugs and malformed order references separately", () => {
    const result = validateGuestOrderLookup("store", "AF-not-a-reference");

    expect(result.valid).toBe(false);
    expect(result.errors.storeSlug).toBe("This store slug is reserved");
    expect(result.errors.orderNumber).toBe("Invalid order number");
  });
});
