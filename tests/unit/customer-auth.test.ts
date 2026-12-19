import { describe, expect, it } from "vitest";
import { isSupportedCheckoutCountry } from "@/domain/commerce/countries";
import { storefrontQuerySchema } from "@/domain/storefront/schemas";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";

describe("Customer auth redirect safety, discovery query, and country validation", () => {
  it("accepts only safe relative same-origin redirect paths", () => {
    expect(sanitizeRedirectPath("/account")).toBe("/account");
    expect(sanitizeRedirectPath("/store/noor-needle?sort=price_asc")).toBe(
      "/store/noor-needle?sort=price_asc",
    );
    expect(sanitizeRedirectPath("//evil.example.com")).toBe("/onboarding");
    expect(sanitizeRedirectPath("https://evil.example.com")).toBe("/onboarding");
    expect(sanitizeRedirectPath("/\\evil.example.com")).toBe("/onboarding");
    expect(sanitizeRedirectPath("/account\r\nSet-Cookie: a=1")).toBe("/onboarding");
    expect(sanitizeRedirectPath(undefined, "/account")).toBe("/account");
  });

  it("normalizes storefront discovery filters and inverted price ranges safely", () => {
    const parsed = storefrontQuerySchema.parse({
      search: "  Velvet  ",
      collection: "Winter-Edit",
      availability: "in_stock",
      minPrice: "500",
      maxPrice: "100",
      sort: "price_asc",
      page: "2",
    });

    expect(parsed).toEqual({
      search: "Velvet",
      collection: "winter-edit",
      availability: "in_stock",
      minPrice: 100,
      maxPrice: 500,
      sort: "price_asc",
      page: 2,
      pageSize: 12,
    });
    expect(storefrontQuerySchema.safeParse({ minPrice: -5 }).success).toBe(false);
    expect(storefrontQuerySchema.safeParse({ collection: "../bad" }).success).toBe(false);
  });

  it("restricts checkout countries to the authoritative supported country list", () => {
    expect(isSupportedCheckoutCountry("PK")).toBe(true);
    expect(isSupportedCheckoutCountry("us")).toBe(true);
    expect(isSupportedCheckoutCountry("XX")).toBe(false);
    expect(isSupportedCheckoutCountry("ZZ")).toBe(false);
  });
});
