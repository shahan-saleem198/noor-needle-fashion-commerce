import { z } from "zod";

export const STOREFRONT_SORT_OPTIONS = ["newest", "price_asc", "price_desc"] as const;
export type StorefrontSortOption = (typeof STOREFRONT_SORT_OPTIONS)[number];

export const STOREFRONT_AVAILABILITY_FILTERS = ["all", "in_stock"] as const;
export type StorefrontAvailabilityFilter = (typeof STOREFRONT_AVAILABILITY_FILTERS)[number];

const optionalPriceSchema = z.preprocess(
  (value) => {
    if (value === undefined || value === null || value === "") return undefined;
    return value;
  },
  z.coerce.number().finite().min(0, "Minimum price cannot be negative").max(9999999999.99).optional(),
);

export const storefrontQuerySchema = z
  .object({
    search: z.string().trim().max(100).default(""),
    collection: z
      .string()
      .trim()
      .toLowerCase()
      .refine((v) => v === "all" || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v), "Invalid collection")
      .default("all"),
    availability: z.enum(STOREFRONT_AVAILABILITY_FILTERS).default("all"),
    minPrice: optionalPriceSchema,
    maxPrice: optionalPriceSchema,
    sort: z.enum(STOREFRONT_SORT_OPTIONS).default("newest"),
    page: z.coerce.number().int().min(1).max(10000).default(1),
    pageSize: z.coerce.number().int().min(1).max(48).default(12),
  })
  .transform((query) => {
    if (
      query.minPrice !== undefined &&
      query.maxPrice !== undefined &&
      query.minPrice > query.maxPrice
    ) {
      return { ...query, minPrice: query.maxPrice, maxPrice: query.minPrice };
    }
    return query;
  });

export type StorefrontBrowseQuery = z.infer<typeof storefrontQuerySchema>;
