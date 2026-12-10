import { describe, expect, it } from "vitest";
import { collectionInputSchema, productInputSchema } from "@/domain/catalog/schemas";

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
});
