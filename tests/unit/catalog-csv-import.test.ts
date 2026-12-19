import { describe, expect, it } from "vitest";
import { previewProductCsv, PRODUCT_CSV_HEADERS } from "@/domain/catalog/csv-import";

const headers = PRODUCT_CSV_HEADERS.join(",");

describe("previewProductCsv", () => {
  it("validates genuine rows without persisting them and derives a slug when omitted", () => {
    const result = previewProductCsv(`${headers}\n"Linen Shirt",LIN-001,42.50,8,,,,draft,https://cdn.example.com/shirt.jpg,Front view`);
    expect(result.errors).toEqual([]);
    expect(result.rows).toHaveLength(1);
    expect(result.rows[0]?.valid).toBe(true);
    expect(result.rows[0]?.product).toMatchObject({ name: "Linen Shirt", slug: "linen-shirt", sku: "LIN-001", price: 42.5, inventory_quantity: 8, status: "draft" });
    expect(result.rows[0]?.imageUrl).toBe("https://cdn.example.com/shirt.jpg");
  });

  it("supports escaped quotes and commas in quoted fields", () => {
    const result = previewProductCsv(`name,sku,price,inventory_quantity,description\n"Shirt, relaxed","SKU-1",10,3,"Soft ""washed"" cotton"`);
    expect(result.rows[0]?.valid).toBe(true);
    expect(result.rows[0]?.product?.name).toBe("Shirt, relaxed");
    expect(result.rows[0]?.product?.description).toBe('Soft "washed" cotton');
  });

  it("rejects invalid product fields, repeated SKUs/slugs and insecure image URLs", () => {
    const result = previewProductCsv(`name,sku,price,inventory_quantity,slug,image_url\nTop,SKU-1,-2,1,same,http://example.com/a.jpg\nTop 2,SKU-1,5,1,same,`);
    expect(result.rows.every((row) => !row.valid)).toBe(true);
    expect(result.rows[0]?.errors.join(" ")).toContain("image_url");
    expect(result.rows[1]?.errors.join(" ")).toContain("SKU is repeated");
    expect(result.rows[1]?.errors.join(" ")).toContain("Slug is repeated");
  });

  it("reports missing or unsupported headers without processing rows", () => {
    const missing = previewProductCsv("name,sku,price\nSample,SKU,2");
    expect(missing.errors.join(" ")).toContain("inventory_quantity");
    const unsupported = previewProductCsv("name,sku,price,inventory_quantity,size\nSample,SKU,2,1,M");
    expect(unsupported.errors.join(" ")).toContain("Unsupported column");
    expect(unsupported.errors.join(" ")).toContain("size");
  });

  it("rejects unclosed quoted fields", () => {
    const result = previewProductCsv('name,sku,price,inventory_quantity\n"unfinished,SKU-1,2,3');
    expect(result.errors).toContain("CSV mein quoted field mukammal nahi hai.");
  });

  it("rejects quote characters inside unquoted fields", () => {
    const result = previewProductCsv('name,sku,price,inventory_quantity\nPro"duct,SKU-1,2,3');
    expect(result.errors).toContain("CSV mein quoted field ke baad ghair-mutawaqqa text ya unquoted quote mojood hai.");
  });

  it("rejects unexpected text after a closing quote", () => {
    const result = previewProductCsv('name,sku,price,inventory_quantity\n"Product"junk,SKU-1,2,3');
    expect(result.errors).toContain("CSV mein quoted field ke baad ghair-mutawaqqa text ya unquoted quote mojood hai.");
  });
});
