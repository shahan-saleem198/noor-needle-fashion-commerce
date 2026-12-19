import { describe, expect, it } from "vitest";
import { validateCheckoutFields } from "@/domain/commerce/checkout-field-validation";

const validCheckout = {
  customer_name: "Sam Customer",
  customer_phone: "+1 555 010 1234",
  customer_email: "sam@example.test",
  address_line1: "10 Market Street",
  address_line2: "Suite 4",
  city: "Example City",
  region: "CA",
  postal_code: "90210",
  country_code: "US",
};

describe("checkout field validation", () => {
  it("accepts valid contact and delivery fields through the canonical checkout schema", () => {
    expect(validateCheckoutFields(validCheckout)).toEqual({ valid: true, errors: {} });
  });

  it("maps invalid values to accessible field-level messages", () => {
    const result = validateCheckoutFields({
      ...validCheckout,
      customer_name: "   ",
      customer_email: "not-an-email",
      customer_phone: "x",
      address_line1: " ",
      country_code: "ZZ",
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toMatchObject({
      customer_name: "Enter your name",
      customer_email: expect.any(String),
      customer_phone: "Enter a valid phone number",
      address_line1: "Enter a delivery address",
      country_code: "Select a supported delivery country",
    });
  });
});
