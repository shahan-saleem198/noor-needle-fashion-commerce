import { z } from "zod";
import { TENANT_ROLES } from "./types";

const RESERVED_SLUGS = new Set([
  "admin",
  "api",
  "app",
  "auth",
  "billing",
  "dashboard",
  "login",
  "onboarding",
  "pricing",
  "settings",
  "signup",
  "store",
  "www",
]);

export const tenantSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Slug must be at least 3 characters")
  .max(48, "Slug must be at most 48 characters")
  .regex(
    /^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/,
    "Slug must contain only lowercase letters, numbers, and interior hyphens",
  )
  .refine((slug) => !slug.includes("--"), "Slug cannot contain consecutive hyphens")
  .refine((slug) => !RESERVED_SLUGS.has(slug), "This store slug is reserved");

export const createTenantSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Store name must be at least 2 characters")
    .max(100, "Store name must be at most 100 characters"),
  slug: tenantSlugSchema,
  currency: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, "Currency must be a 3-letter ISO code")
    .default("USD"),
});

export const tenantRoleSchema = z.enum(TENANT_ROLES);

export const addTenantMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email("Valid email address is required"),
  role: tenantRoleSchema,
});

export const updateTenantMemberRoleSchema = z.object({
  membershipId: z.string().uuid("Invalid membership ID"),
  role: tenantRoleSchema,
});

export const updateProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(1, "Full name cannot be empty")
    .max(100, "Full name must be at most 100 characters")
    .nullable()
    .optional(),
  avatarUrl: z.string().url("Avatar URL must be valid").nullable().optional(),
});

export const SUPPORTED_CURRENCIES = ["PKR", "USD", "EUR", "GBP", "CAD", "AED", "SAR", "AUD"] as const;
export type SupportedCurrency = (typeof SUPPORTED_CURRENCIES)[number];

export const updateStoreProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Store name must be at least 2 characters")
      .max(100, "Store name must be at most 100 characters"),
    currency: z
      .string()
      .trim()
      .toUpperCase()
      .refine(
        (code): code is SupportedCurrency =>
          (SUPPORTED_CURRENCIES as readonly string[]).includes(code),
        "Select a supported store currency",
      ),
  })
  .strict();

export type UpdateStoreProfileInput = z.infer<typeof updateStoreProfileSchema>;
export type CreateTenantInput = z.infer<typeof createTenantSchema>;
export type AddTenantMemberInput = z.infer<typeof addTenantMemberSchema>;
export type UpdateTenantMemberRoleInput = z.infer<typeof updateTenantMemberRoleSchema>;
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
