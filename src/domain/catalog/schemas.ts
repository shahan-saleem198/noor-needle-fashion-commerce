import { z } from "zod";
import { CATALOG_STATUSES } from "./types";

export const catalogStatusSchema = z.enum(CATALOG_STATUSES);

const catalogSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Slug is required")
  .max(160, "Slug must be at most 160 characters")
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters and numbers separated by hyphens");

const moneySchema = z
  .number({ invalid_type_error: "Enter a valid price" })
  .finite("Enter a valid price")
  .min(0, "Price cannot be negative")
  .max(9999999999.99, "Price is too large")
  .refine(
    (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-8,
    "Use no more than two decimal places",
  );

export const productInputSchema = z
  .object({
    name: z.string().trim().min(1, "Product name is required").max(160),
    slug: catalogSlugSchema,
    description: z.string().trim().max(10000, "Description is too long").default(""),
    price: moneySchema,
    compare_at_price: moneySchema.nullable().default(null),
    sku: z.string().trim().min(1, "SKU is required").max(100),
    status: catalogStatusSchema.default("draft"),
    inventory_quantity: z.number().int("Inventory must be a whole number").min(0).max(2147483647),
  })
  .strict()
  .superRefine((product, context) => {
    if (product.compare_at_price !== null && product.compare_at_price < product.price) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["compare_at_price"],
        message: "Compare-at price must be equal to or greater than the selling price",
      });
    }
  });

export const collectionInputSchema = z
  .object({
    name: z.string().trim().min(1, "Collection name is required").max(160),
    slug: catalogSlugSchema,
    description: z.string().trim().max(5000, "Description is too long").default(""),
    status: catalogStatusSchema.default("draft"),
  })
  .strict();

export const catalogRecordIdSchema = z.string().uuid("Invalid catalog record ID");

export type ParsedProductInput = z.infer<typeof productInputSchema>;
export type ParsedCollectionInput = z.infer<typeof collectionInputSchema>;
