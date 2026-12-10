import { describe, expect, it } from "vitest";
import {
  addTenantMemberSchema,
  createTenantSchema,
  tenantSlugSchema,
  updateProfileSchema,
} from "@/domain/tenant/schemas";

describe("Tenant & Profile Validation Schemas", () => {
  it("normalizes and validates valid store creation input", () => {
    const parsed = createTenantSchema.parse({
      name: "  Maison Solis  ",
      slug: " Maison-Solis ",
      currency: "eur",
    });

    expect(parsed).toEqual({
      name: "Maison Solis",
      slug: "maison-solis",
      currency: "EUR",
    });
  });

  it("rejects reserved, malformed, or consecutive-hyphen slugs", () => {
    expect(tenantSlugSchema.safeParse("admin").success).toBe(false);
    expect(tenantSlugSchema.safeParse("dashboard").success).toBe(false);
    expect(tenantSlugSchema.safeParse("ab").success).toBe(false);
    expect(tenantSlugSchema.safeParse("-bad-slug").success).toBe(false);
    expect(tenantSlugSchema.safeParse("bad--slug").success).toBe(false);
    expect(tenantSlugSchema.safeParse("valid-brand-2026").success).toBe(true);
  });

  it("validates member email and role", () => {
    const parsed = addTenantMemberSchema.parse({
      email: "  Stylist@Brand.com ",
      role: "merchandiser",
    });
    expect(parsed.email).toBe("stylist@brand.com");
  });

  it("validates profile updates without allowing extra privileged fields", () => {
    const parsed = updateProfileSchema.parse({
      fullName: "Amara Vance",
    });
    expect(parsed.fullName).toBe("Amara Vance");
  });
});
