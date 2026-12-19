import { z } from "zod";
import { CATALOG_STATUSES, PRODUCT_SORT_OPTIONS, PRODUCT_STOCK_FILTERS } from "./types";

export const MAX_PRODUCT_IMAGES = 12;

export const catalogStatusSchema = z.enum(CATALOG_STATUSES);

export const inventoryQuantitySchema = z
  .number({ invalid_type_error: "Inventory must be a whole number" })
  .int("Inventory must be a whole number")
  .min(0, "Inventory cannot be negative")
  .max(2147483647, "Inventory exceeds supported limit");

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
    inventory_quantity: inventoryQuantitySchema,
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

export const productImageUrlSchema = z
  .string()
  .trim()
  .min(1, "Image URL is required")
  .max(2048, "Image URL is too long")
  .refine((value) => !/\s/.test(value), "Image URL cannot contain spaces")
  .refine((value) => {
    try {
      const parsed = new URL(value);
      return parsed.protocol === "https:" && !parsed.username && !parsed.password && Boolean(parsed.hostname);
    } catch {
      return false;
    }
  }, "Use a valid public https:// image URL without credentials");

export const productImageInputSchema = z
  .object({
    image_url: productImageUrlSchema,
    alt_text: z.string().trim().max(500, "Alt text must be at most 500 characters").default(""),
    sort_order: z.number().int().min(0).max(1000).optional(),
  })
  .strict();

export const productQuerySchema = z.object({
  search: z.string().trim().max(100).default(""),
  status: z.enum(["all", ...CATALOG_STATUSES]).default("all"),
  stock: z.enum(PRODUCT_STOCK_FILTERS).default("all"),
  collectionId: z.string().trim().refine((v) => v === "all" || z.string().uuid().safeParse(v).success, {
    message: "Invalid collection filter",
  }).default("all"),
  sort: z.enum(PRODUCT_SORT_OPTIONS).default("newest"),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(12),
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
export const catalogRecordIdArraySchema = z.array(catalogRecordIdSchema).max(100);

export type ParsedProductInput = z.infer<typeof productInputSchema>;
export type ParsedCollectionInput = z.infer<typeof collectionInputSchema>;
export type ParsedProductImageInput = z.infer<typeof productImageInputSchema>;
export type ParsedProductQuery = z.infer<typeof productQuerySchema>;
