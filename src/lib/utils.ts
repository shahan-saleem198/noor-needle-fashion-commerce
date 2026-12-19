import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Normalizes a user search query for safe inclusion inside PostgREST `.or()`
 * `.ilike.%term%` filters, stripping grammar delimiters and escaping LIKE wildcards.
 */
export function sanitizeSearchTerm(raw: string, maxLength = 100): string {
  return raw
    .trim()
    .slice(0, maxLength)
    .replace(/[,()*\\"']/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[%_]/g, "\\$&");
}

/**
 * Computes consistent 1-based pagination bounds from total count and requested page.
 */
export function computePagination(total: number, requestedPage: number, pageSize: number) {
  const safeTotal = Math.max(0, total);
  const totalPages = Math.max(1, Math.ceil(safeTotal / pageSize));
  const page = Math.min(Math.max(1, Math.trunc(requestedPage)), totalPages);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  return { page, pageSize, total: safeTotal, totalPages, from, to };
}
