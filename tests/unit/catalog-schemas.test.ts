import { describe, expect, it } from "vitest";
import {
  collectionInputSchema,
  inventoryQuantitySchema,
  productImageInputSchema,
  productImageUrlSchema,
  productInputSchema,
  productQuerySchema,
} from "@/domain/catalog/schemas";

const validProduct = {
  name: " Linen shirt ",
  slug: " Linen-Shirt ",
  description: "  A relaxed woven shirt.  ",
  price: 129.9,
  compare_at_price: 150,
  sku: " LIN-SH-01 ",
  status: "draft",
  inventory_quantity: 12,
};

describe("Catalog validation schemas", () => {
  it("normalizes and validates a product without trusting tenant identity from the client", () => {
    expect(productInputSchema.parse(validProduct)).toEqual({
      name: "Linen shirt",
      slug: "linen-shirt",
      description: "A relaxed woven shirt.",
      price: 129.9,
      compare_at_price: 150,
      sku: "LIN-SH-01",
      status: "draft",
      inventory_quantity: 12,
    });
    expect(productInputSchema.safeParse({ ...validProduct, tenant_id: "tenant-from-browser" }).success).toBe(false);
  });

  it("rejects negative values, invalid status, decimal inventory, and compare-at below price", () => {
    expect(productInputSchema.safeParse({ ...validProduct, price: -1 }).success).toBe(false);
    expect(productInputSchema.safeParse({ ...validProduct, inventory_quantity: 1.5 }).success).toBe(false);
    expect(productInputSchema.safeParse({ ...validProduct, compare_at_price: 100 }).success).toBe(false);
    expect(productInputSchema.safeParse({ ...validProduct, status: "published" }).success).toBe(false);
  });

  it("rejects unsafe slugs and more than two decimal places", () => {
    expect(productInputSchema.safeParse({ ...validProduct, slug: "../other-tenant" }).success).toBe(false);
    expect(productInputSchema.safeParse({ ...validProduct, price: 1.005 }).success).toBe(false);
  });

  it("validates and normalizes collection fields and rejects injected tenant IDs", () => {
    expect(collectionInputSchema.parse({ name: " Spring Edit ", slug: "Spring-Edit", description: "  Light layers  ", status: "active" })).toEqual({
      name: "Spring Edit",
      slug: "spring-edit",
      description: "Light layers",
      status: "active",
    });
    expect(collectionInputSchema.safeParse({ name: "Edit", slug: "edit", tenant_id: "other" }).success).toBe(false);
  });

  it("validates public HTTPS product image URLs and rejects unsafe schemes or credentials", () => {
    expect(productImageUrlSchema.safeParse("https://cdn.example.com/lookbook/silk.jpg").success).toBe(true);
    expect(productImageUrlSchema.safeParse("http://cdn.example.com/lookbook/silk.jpg").success).toBe(false);
    expect(productImageUrlSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(productImageUrlSchema.safeParse("https://user:pass@cdn.example.com/img.jpg").success).toBe(false);
    expect(productImageUrlSchema.safeParse("https://cdn.example.com/my image.jpg").success).toBe(false);
    expect(
      productImageInputSchema.parse({
        image_url: " https://cdn.example.com/kurta.webp ",
        alt_text: "  Silk kurta front  ",
      }),
    ).toEqual({
      image_url: "https://cdn.example.com/kurta.webp",
      alt_text: "Silk kurta front",
    });
  });

  it("validates inventory integer boundaries and product listing query filters", () => {
    expect(inventoryQuantitySchema.safeParse(0).success).toBe(true);
    expect(inventoryQuantitySchema.safeParse(-1).success).toBe(false);
    expect(inventoryQuantitySchema.safeParse(1.5).success).toBe(false);
    expect(productQuerySchema.parse({})).toEqual({
      search: "",
      status: "all",
      stock: "all",
      collectionId: "all",
      sort: "newest",
      page: 1,
      pageSize: 12,
    });
    expect(productQuerySchema.safeParse({ collectionId: "not-a-uuid" }).success).toBe(false);
  });
});
