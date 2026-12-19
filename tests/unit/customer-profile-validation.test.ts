import { describe, expect, it } from "vitest";
import { validateCustomerProfileFields } from "@/domain/tenant/customer-profile-validation";

describe("customer profile field validation", () => {
  it("accepts supported profile fields and maps a blank optional avatar to null", () => {
    expect(validateCustomerProfileFields("  Sam Customer  ", "")).toEqual({
      valid: true,
      errors: {},
      values: { fullName: "Sam Customer", avatarUrl: null },
    });
  });

  it("returns field-specific errors for an empty name and an unsafe avatar URL", () => {
    const result = validateCustomerProfileFields("   ", "http://example.test/avatar.png");

    expect(result.valid).toBe(false);
    expect(result.errors.fullName).toBe("Full name cannot be empty");
    expect(result.errors.avatarUrl).toBe("Use a valid public https:// URL without credentials");
  });
});
