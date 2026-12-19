import { productImageInputSchema, productInputSchema, type ParsedProductInput } from "./schemas";

export const PRODUCT_CSV_HEADERS = [
  "name",
  "sku",
  "price",
  "inventory_quantity",
  "slug",
  "description",
  "compare_at_price",
  "status",
  "image_url",
  "image_alt_text",
] as const;

export const REQUIRED_PRODUCT_CSV_HEADERS = ["name", "sku", "price", "inventory_quantity"] as const;
export const MAX_PRODUCT_IMPORT_ROWS = 500;
export const MAX_PRODUCT_IMPORT_BYTES = 1_048_576;

export interface ProductCsvPreviewRow {
  rowNumber: number;
  valid: boolean;
  errors: string[];
  product?: ParsedProductInput;
  imageUrl?: string;
  imageAltText?: string;
}

export interface ProductCsvPreview {
  headers: string[];
  rows: ProductCsvPreviewRow[];
  errors: string[];
}

function parseCsvMatrix(input: string): { matrix: string[][]; error?: string } {
  const text = input.replace(/^\uFEFF/, "");
  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  let closedQuote = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (quoted) {
      if (char === '"' && text[index + 1] === '"') {
        cell += '"';
        index += 1;
      } else if (char === '"') {
        quoted = false;
        closedQuote = true;
      } else {
        cell += char;
      }
      continue;
    }

    if (char === '"' && cell.length === 0) {
      quoted = true;
    } else if (char === '"') {
      return { matrix: [], error: "CSV mein quoted field ke baad ghair-mutawaqqa text ya unquoted quote mojood hai." };
    } else if (char === ",") {
      row.push(cell);
      cell = "";
      closedQuote = false;
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[index + 1] === "\n") index += 1;
      row.push(cell);
      if (row.some((value) => value.trim() !== "")) matrix.push(row);
      row = [];
      cell = "";
      closedQuote = false;
    } else {
      if (closedQuote) {
        return { matrix: [], error: "CSV mein quoted field ke baad ghair-mutawaqqa text ya unquoted quote mojood hai." };
      }
      cell += char;
    }
  }

  if (quoted) return { matrix: [], error: "CSV mein quoted field mukammal nahi hai." };
  row.push(cell);
  if (row.some((value) => value.trim() !== "")) matrix.push(row);
  return { matrix };
}

function makeSlug(name: string): string {
  return name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 160);
}

export function previewProductCsv(input: string): ProductCsvPreview {
  const parsed = parseCsvMatrix(input);
  if (parsed.error) return { headers: [], rows: [], errors: [parsed.error] };
  if (parsed.matrix.length === 0) return { headers: [], rows: [], errors: ["CSV file khali hai."] };

  const [headerRow = []] = parsed.matrix;
  const headers = headerRow.map((value) => value.trim().toLowerCase());
  const errors: string[] = [];
  const headerSet = new Set(headers);
  const duplicates = headers.filter((header, index) => headers.indexOf(header) !== index);
  const unknown = headers.filter((header) => !PRODUCT_CSV_HEADERS.includes(header as (typeof PRODUCT_CSV_HEADERS)[number]));
  const missing = REQUIRED_PRODUCT_CSV_HEADERS.filter((header) => !headerSet.has(header));

  if (duplicates.length) errors.push(`Duplicate column(s): ${[...new Set(duplicates)].join(", ")}.`);
  if (unknown.length) errors.push(`Unsupported column(s): ${[...new Set(unknown)].join(", ")}. Supported columns: ${PRODUCT_CSV_HEADERS.join(", ")}.`);
  if (missing.length) errors.push(`Required column(s) missing: ${missing.join(", ")}.`);
  if (errors.length) return { headers, rows: [], errors };

  const dataRows = parsed.matrix.slice(1);
  if (dataRows.length > MAX_PRODUCT_IMPORT_ROWS) {
    return { headers, rows: [], errors: [`Maximum ${MAX_PRODUCT_IMPORT_ROWS} product rows per file are supported for preview.`] };
  }

  const seenSkus = new Set<string>();
  const seenSlugs = new Set<string>();
  const rows = dataRows.map((values, index): ProductCsvPreviewRow => {
    const rowNumber = index + 2;
    const errorsForRow: string[] = [];
    if (values.length !== headers.length) {
      return { rowNumber, valid: false, errors: [`Expected ${headers.length} columns but found ${values.length}.`] };
    }

    const record = Object.fromEntries(headers.map((header, cellIndex) => [header, values[cellIndex]?.trim() ?? ""]));
    const name = record.name ?? "";
    const slug = record.slug || makeSlug(name);
    const sku = record.sku ?? "";
    const parsedProduct = productInputSchema.safeParse({
      name,
      slug,
      description: record.description ?? "",
      price: record.price === "" ? Number.NaN : Number(record.price),
      compare_at_price: record.compare_at_price ? Number(record.compare_at_price) : null,
      sku,
      status: record.status || "draft",
      inventory_quantity: record.inventory_quantity === "" ? Number.NaN : Number(record.inventory_quantity),
    });

    if (!parsedProduct.success) {
      errorsForRow.push(...parsedProduct.error.issues.map((issue) => `${issue.path.join(".") || "row"}: ${issue.message}`));
    }
    if (record.image_url) {
      const image = productImageInputSchema.safeParse({ image_url: record.image_url, alt_text: record.image_alt_text ?? "" });
      if (!image.success) {
        errorsForRow.push(...image.error.issues.map((issue) => `image_${issue.path[0] === "alt_text" ? "alt_text" : "url"}: ${issue.message}`));
      }
    } else if ((record.image_alt_text ?? "").length > 500) {
      errorsForRow.push("image_alt_text: Alt text must be at most 500 characters");
    }

    const normalizedSku = sku.toLowerCase();
    if (normalizedSku && seenSkus.has(normalizedSku)) errorsForRow.push("SKU is repeated in this file.");
    if (normalizedSku) seenSkus.add(normalizedSku);
    const normalizedSlug = slug.toLowerCase();
    if (normalizedSlug && seenSlugs.has(normalizedSlug)) errorsForRow.push("Slug is repeated in this file.");
    if (normalizedSlug) seenSlugs.add(normalizedSlug);

    return {
      rowNumber,
      valid: errorsForRow.length === 0,
      errors: errorsForRow,
      ...(parsedProduct.success ? { product: parsedProduct.data } : {}),
      ...(record.image_url ? { imageUrl: record.image_url } : {}),
      ...(record.image_alt_text ? { imageAltText: record.image_alt_text } : {}),
    };
  });

  return { headers, rows, errors };
}
