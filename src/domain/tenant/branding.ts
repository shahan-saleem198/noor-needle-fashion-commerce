import { z } from "zod";

export const BRANDING_PRESET_IDS = [
  "shahcart-atelier",
  "minimalist",
  "editorial",
  "luxury-noir",
] as const;
export type BrandingPresetId = (typeof BRANDING_PRESET_IDS)[number];

export const HEADING_FONTS = ["editorial", "georgia", "palatino", "modern-sans"] as const;
export type HeadingFontKey = (typeof HEADING_FONTS)[number];

export const BODY_FONTS = ["sans", "system", "readable-serif"] as const;
export type BodyFontKey = (typeof BODY_FONTS)[number];

export const RADIUS_STYLES = ["none", "subtle", "rounded"] as const;
export type BrandingRadius = (typeof RADIUS_STYLES)[number];

export interface StoreBrandingConfig {
  version: 1;
  presetId: BrandingPresetId;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  textColor: string;
  headingFont: HeadingFontKey;
  bodyFont: BodyFontKey;
  borderRadius: BrandingRadius;
  tagline: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  bannerUrl: string | null;
}

export const HEADING_FONT_LABELS: Record<HeadingFontKey, string> = {
  editorial: "Atelier Serif (Iowan / Baskerville)",
  georgia: "Classic Editorial (Georgia)",
  palatino: "Heritage Serif (Palatino)",
  "modern-sans": "Modern Sans (Inter / System)",
};

export const BODY_FONT_LABELS: Record<BodyFontKey, string> = {
  sans: "Clean Sans (Inter)",
  system: "Geometric System Sans",
  "readable-serif": "Soft Editorial Serif",
};

const HEADING_FONT_STACKS: Record<HeadingFontKey, string> = {
  editorial: '"Iowan Old Style", "Baskerville", "Palatino Linotype", Georgia, serif',
  georgia: 'Georgia, "Times New Roman", Times, serif',
  palatino: '"Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif',
  "modern-sans": "var(--font-sans), ui-sans-serif, system-ui, -apple-system, sans-serif",
};

const BODY_FONT_STACKS: Record<BodyFontKey, string> = {
  sans: "var(--font-sans), ui-sans-serif, system-ui, -apple-system, sans-serif",
  system: 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
  "readable-serif": 'Georgia, "Iowan Old Style", serif',
};

export const BRANDING_PRESETS: Record<
  BrandingPresetId,
  {
    name: string;
    description: string;
    config: Omit<StoreBrandingConfig, "logoUrl" | "faviconUrl" | "bannerUrl" | "tagline">;
  }
> = {
  "shahcart-atelier": {
    name: "SHAHCART Burgundy",
    description: "Deep burgundy primary accents with warm ivory surfaces and editorial serif headings.",
    config: {
      version: 1,
      presetId: "shahcart-atelier",
      primaryColor: "#661830",
      secondaryColor: "#EFECE6",
      backgroundColor: "#FAF8F4",
      textColor: "#24191D",
      headingFont: "editorial",
      bodyFont: "sans",
      borderRadius: "none",
    },
  },
  minimalist: {
    name: "Monochrome Atelier",
    description: "Sharp obsidian ink on crisp white surfaces for contemporary ready-to-wear.",
    config: {
      version: 1,
      presetId: "minimalist",
      primaryColor: "#141414",
      secondaryColor: "#F4F4F2",
      backgroundColor: "#FFFFFF",
      textColor: "#111111",
      headingFont: "modern-sans",
      bodyFont: "sans",
      borderRadius: "subtle",
    },
  },
  editorial: {
    name: "Sandstone Couture",
    description: "Warm charcoal and terracotta accents with soft stone ivory framing.",
    config: {
      version: 1,
      presetId: "editorial",
      primaryColor: "#7C2D12",
      secondaryColor: "#F3ECE1",
      backgroundColor: "#FAF8F5",
      textColor: "#1C1917",
      headingFont: "palatino",
      bodyFont: "sans",
      borderRadius: "none",
    },
  },
  "luxury-noir": {
    name: "Noir Eveningwear",
    description: "Midnight obsidian backdrop with warm champagne ivory typography.",
    config: {
      version: 1,
      presetId: "luxury-noir",
      primaryColor: "#C9A96E",
      secondaryColor: "#1F1F23",
      backgroundColor: "#09090B",
      textColor: "#FAF7F2",
      headingFont: "georgia",
      bodyFont: "sans",
      borderRadius: "none",
    },
  },
};

export const DEFAULT_STORE_BRANDING: StoreBrandingConfig = {
  ...BRANDING_PRESETS["shahcart-atelier"].config,
  tagline: "The official store",
  logoUrl: null,
  faviconUrl: null,
  bannerUrl: null,
};

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Enter a valid 6-digit hex color (e.g. #661830)")
  .transform((val) => val.toUpperCase());

export const safeBrandingMediaUrlSchema = z
  .string()
  .trim()
  .max(2048, "Media URL is too long")
  .refine((value) => value === "" || !/\s/.test(value), "Media URL cannot contain spaces")
  .refine((value) => {
    if (value === "") return true;
    try {
      const parsed = new URL(value);
      return parsed.protocol === "https:" && !parsed.username && !parsed.password && Boolean(parsed.hostname);
    } catch {
      return false;
    }
  }, "Use a valid public https:// URL without credentials")
  .transform((value) => (value === "" ? null : value));

export const storeBrandingSchema = z.object({
  version: z.literal(1).default(1),
  presetId: z.enum(BRANDING_PRESET_IDS).default("shahcart-atelier"),
  primaryColor: hexColorSchema,
  secondaryColor: hexColorSchema,
  backgroundColor: hexColorSchema,
  textColor: hexColorSchema,
  headingFont: z.enum(HEADING_FONTS).default("editorial"),
  bodyFont: z.enum(BODY_FONTS).default("sans"),
  borderRadius: z.enum(RADIUS_STYLES).default("none"),
  tagline: z.string().trim().max(120, "Tagline must be at most 120 characters").default("The official store"),
  logoUrl: safeBrandingMediaUrlSchema.nullable().default(null),
  faviconUrl: safeBrandingMediaUrlSchema.nullable().default(null),
  bannerUrl: safeBrandingMediaUrlSchema.nullable().default(null),
});

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const r = Number.parseInt(clean.slice(0, 2), 16) || 0;
  const g = Number.parseInt(clean.slice(2, 4), 16) || 0;
  const b = Number.parseInt(clean.slice(4, 6), 16) || 0;
  return [r, g, b];
}

function linearChannel(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

/**
 * Computes WCAG 2.1 contrast ratio between two 6-digit hex colors.
 */
export function getContrastRatio(hexA: string, hexB: string): number {
  const [r1, g1, b1] = parseHexRgb(hexA);
  const [r2, g2, b2] = parseHexRgb(hexB);
  const l1 = 0.2126 * linearChannel(r1) + 0.7152 * linearChannel(g1) + 0.0722 * linearChannel(b1);
  const l2 = 0.2126 * linearChannel(r2) + 0.7152 * linearChannel(g2) + 0.0722 * linearChannel(b2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

/**
 * Picks crisp dark or ivory foreground ink that maximizes contrast on top of `bgHex`.
 */
export function getAccessibleForeground(bgHex: string): string {
  const lightInk = "#FAF8F4";
  const darkInk = "#161113";
  return getContrastRatio(bgHex, lightInk) >= getContrastRatio(bgHex, darkInk) ? lightInk : darkInk;
}

/**
 * Converts a 6-digit hex color into space-separated HSL channels (`H S% L%`)
 * matching Tailwind's `hsl(var(--token))` CSS variable convention.
 */
export function hexToHslChannels(hex: string): string {
  const [rRaw, gRaw, bRaw] = parseHexRgb(hex);
  const r = rRaw / 255;
  const g = gRaw / 255;
  const b = bRaw / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  if (max === min) {
    return `0 0% ${Math.round(l * 100)}%`;
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === r) {
    h = (g - b) / d + (g < b ? 6 : 0);
  } else if (max === g) {
    h = (b - r) / d + 2;
  } else {
    h = (r - g) / d + 4;
  }
  h /= 6;

  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

/**
 * Safely merges persisted or partial `tenants.theme_config` JSONB with the default
 * SHAHCART theme so invalid or missing fields never break storefront rendering.
 */
export function resolveStoreBranding(rawThemeConfig: unknown): StoreBrandingConfig {
  if (!rawThemeConfig || typeof rawThemeConfig !== "object" || Array.isArray(rawThemeConfig)) {
    return DEFAULT_STORE_BRANDING;
  }

  const record = rawThemeConfig as Record<string, unknown>;
  const presetCandidate =
    typeof record.presetId === "string" &&
    BRANDING_PRESET_IDS.includes(record.presetId as BrandingPresetId)
      ? BRANDING_PRESETS[record.presetId as BrandingPresetId].config
      : BRANDING_PRESETS["shahcart-atelier"].config;

  const candidate = {
    version: 1,
    presetId: presetCandidate.presetId,
    primaryColor: typeof record.primaryColor === "string" ? record.primaryColor : presetCandidate.primaryColor,
    secondaryColor:
      typeof record.secondaryColor === "string" ? record.secondaryColor : presetCandidate.secondaryColor,
    backgroundColor:
      typeof record.backgroundColor === "string" ? record.backgroundColor : presetCandidate.backgroundColor,
    textColor: typeof record.textColor === "string" ? record.textColor : presetCandidate.textColor,
    headingFont: typeof record.headingFont === "string" ? record.headingFont : presetCandidate.headingFont,
    bodyFont: typeof record.bodyFont === "string" ? record.bodyFont : presetCandidate.bodyFont,
    borderRadius: typeof record.borderRadius === "string" ? record.borderRadius : presetCandidate.borderRadius,
    tagline: typeof record.tagline === "string" ? record.tagline : DEFAULT_STORE_BRANDING.tagline,
    logoUrl: typeof record.logoUrl === "string" ? record.logoUrl : "",
    faviconUrl: typeof record.faviconUrl === "string" ? record.faviconUrl : "",
    bannerUrl: typeof record.bannerUrl === "string" ? record.bannerUrl : "",
  };

  const parsed = storeBrandingSchema.safeParse(candidate);
  return parsed.success ? parsed.data : DEFAULT_STORE_BRANDING;
}

/**
 * Converts a resolved `StoreBrandingConfig` into tenant-scoped CSS custom
 * properties applied strictly to that store's `StorefrontLayout` wrapper.
 */
export function brandingToCssVars(branding: StoreBrandingConfig): Record<string, string> {
  const primaryFg = getAccessibleForeground(branding.primaryColor);
  const secondaryFg = getAccessibleForeground(branding.secondaryColor);
  const bgLuminanceDark = getContrastRatio(branding.backgroundColor, "#FAF8F4") >= 4.5;
  const cardHex = bgLuminanceDark ? branding.secondaryColor : "#FFFFFF";
  const borderHex = bgLuminanceDark ? "#333338" : "#DFDBD4";
  const radiusValue =
    branding.borderRadius === "rounded" ? "0.75rem" : branding.borderRadius === "subtle" ? "0.25rem" : "0px";

  return {
    "--background": hexToHslChannels(branding.backgroundColor),
    "--foreground": hexToHslChannels(branding.textColor),
    "--card": hexToHslChannels(cardHex),
    "--card-foreground": hexToHslChannels(branding.textColor),
    "--primary": hexToHslChannels(branding.primaryColor),
    "--primary-foreground": hexToHslChannels(primaryFg),
    "--secondary": hexToHslChannels(branding.secondaryColor),
    "--secondary-foreground": hexToHslChannels(secondaryFg),
    "--accent": hexToHslChannels(branding.secondaryColor),
    "--accent-foreground": hexToHslChannels(branding.primaryColor),
    "--border": hexToHslChannels(borderHex),
    "--input": hexToHslChannels(borderHex),
    "--ring": hexToHslChannels(branding.primaryColor),
    "--radius": radiusValue,
    "--font-editorial": HEADING_FONT_STACKS[branding.headingFont],
    "--font-body-store": BODY_FONT_STACKS[branding.bodyFont],
  };
}
