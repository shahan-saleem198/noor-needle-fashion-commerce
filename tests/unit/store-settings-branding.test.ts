import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  BRANDING_PRESETS,
  brandingToCssVars,
  DEFAULT_STORE_BRANDING,
  getAccessibleForeground,
  getContrastRatio,
  hexToHslChannels,
  resolveStoreBranding,
  storeBrandingSchema,
} from "@/domain/tenant/branding";
import { updateStoreProfileSchema } from "@/domain/tenant/schemas";
import { TenantService } from "@/services/tenant.service";

const tenantId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";

function createTenantUpdateMock(result: { data?: unknown; error?: { code?: string; message: string } | null }) {
  const eqs: Array<[string, unknown]> = [];
  let updatedPayload: unknown = null;
  let tableName = "";

  const builder: Record<string, unknown> = {};
  builder.update = vi.fn((payload: unknown) => {
    updatedPayload = payload;
    return builder;
  });
  builder.select = vi.fn(() => builder);
  builder.eq = vi.fn((col: string, val: unknown) => {
    eqs.push([col, val]);
    return builder;
  });
  builder.maybeSingle = vi.fn(async () => ({ data: result.data ?? null, error: result.error ?? null }));

  const from = vi.fn((table: string) => {
    tableName = table;
    return builder;
  });

  return {
    supabase: { from } as unknown as SupabaseClient,
    from,
    eqs,
    getTable: () => tableName,
    getPayload: () => updatedPayload,
  };
}

describe("Store settings & branding validation and service boundaries", () => {
  it("validates store profile updates including PKR currency and rejects invalid inputs", () => {
    expect(updateStoreProfileSchema.parse({ name: "  Noor & Needle  ", currency: "pkr" })).toEqual({
      name: "Noor & Needle",
      currency: "PKR",
    });
    expect(updateStoreProfileSchema.safeParse({ name: "A", currency: "PKR" }).success).toBe(false);
    expect(updateStoreProfileSchema.safeParse({ name: "Noor & Needle", currency: "XYZ" }).success).toBe(false);
    expect(updateStoreProfileSchema.safeParse({ name: "Noor", currency: "PKR", status: "archived" }).success).toBe(false);
  });

  it("validates branding colors, rejects unsafe media URLs, and normalizes partial theme JSON safely", () => {
    const valid = storeBrandingSchema.parse({
      ...BRANDING_PRESETS["shahcart-atelier"].config,
      primaryColor: "#661830",
      tagline: "Handcrafted Couture",
      logoUrl: "https://cdn.example.com/logo.png",
      faviconUrl: "",
      bannerUrl: "https://cdn.example.com/hero.jpg",
    });

    expect(valid.primaryColor).toBe("#661830");
    expect(valid.faviconUrl).toBeNull();
    expect(valid.logoUrl).toBe("https://cdn.example.com/logo.png");

    expect(
      storeBrandingSchema.safeParse({
        ...BRANDING_PRESETS["shahcart-atelier"].config,
        primaryColor: "red",
      }).success,
    ).toBe(false);
    expect(
      storeBrandingSchema.safeParse({
        ...BRANDING_PRESETS["shahcart-atelier"].config,
        logoUrl: "http://insecure.example.com/logo.png",
      }).success,
    ).toBe(false);
    expect(
      storeBrandingSchema.safeParse({
        ...BRANDING_PRESETS["shahcart-atelier"].config,
        bannerUrl: "https://user:secret@example.com/banner.jpg",
      }).success,
    ).toBe(false);

    expect(resolveStoreBranding(null)).toEqual(DEFAULT_STORE_BRANDING);
    expect(resolveStoreBranding({ presetId: "invalid-preset", primaryColor: "bad" })).toEqual(DEFAULT_STORE_BRANDING);
  });

  it("computes WCAG contrast ratios, readable foregrounds, and scoped HSL CSS vars", () => {
    expect(getContrastRatio("#111111", "#FFFFFF")).toBeGreaterThan(15);
    expect(getAccessibleForeground("#661830")).toBe("#FAF8F4");
    expect(getAccessibleForeground("#FAF8F4")).toBe("#161113");
    expect(hexToHslChannels("#FFFFFF")).toBe("0 0% 100%");

    const vars = brandingToCssVars(DEFAULT_STORE_BRANDING);
    expect(vars["--primary"]).toBeTruthy();
    expect(vars["--font-editorial"]).toContain("Georgia");
  });

  it("prevents merchandiser and support from updating store profile or branding before DB calls", async () => {
    const mock = createTenantUpdateMock({});

    await expect(
      TenantService.updateStoreProfile(mock.supabase, tenantId, "merchandiser", { name: "New", currency: "PKR" }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(
      TenantService.updateStoreBranding(mock.supabase, tenantId, "support", DEFAULT_STORE_BRANDING),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mock.from).not.toHaveBeenCalled();
  });

  it("updates core profile and branding scoped by verified tenant ID for owner and admin", async () => {
    const profileMock = createTenantUpdateMock({
      data: { id: tenantId, slug: "noor-needle", name: "Noor Atelier", currency: "PKR" },
    });

    const updatedProfile = await TenantService.updateStoreProfile(profileMock.supabase, tenantId, "owner", {
      name: "Noor Atelier",
      currency: "PKR",
    });
    expect(updatedProfile.name).toBe("Noor Atelier");
    expect(profileMock.getTable()).toBe("tenants");
    expect(profileMock.eqs).toContainEqual(["id", tenantId]);
    expect(profileMock.getPayload()).toEqual({ name: "Noor Atelier", currency: "PKR" });

    const brandingMock = createTenantUpdateMock({
      data: { id: tenantId, theme_config: DEFAULT_STORE_BRANDING },
    });
    await TenantService.updateStoreBranding(brandingMock.supabase, tenantId, "admin", DEFAULT_STORE_BRANDING);
    expect(brandingMock.eqs).toContainEqual(["id", tenantId]);
    expect(brandingMock.getPayload()).toEqual({ theme_config: DEFAULT_STORE_BRANDING });
  });

  it("reports migration 0004 dependency when store_settings table is absent without fabricating records", async () => {
    const mock = createTenantUpdateMock({
      error: { code: "PGRST205", message: "Could not find the table 'public.store_settings'" },
    });

    const probe = await TenantService.probeExtendedSettingsAvailability(mock.supabase, tenantId);
    expect(probe).toEqual({ available: false, blockedBy: "0004" });
  });
});
