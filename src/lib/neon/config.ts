export const SESSION_COOKIE_NAME = "shahcart_session";
export const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

/**
 * Resolves the Neon PostgreSQL connection string from standard Vercel/Neon env vars.
 * Never exposes or logs the URL value.
 */
export function getNeonDatabaseUrl(): string | null {
  const candidate =
    process.env.DATABASE_URL ??
    process.env.POSTGRES_URL ??
    process.env.POSTGRES_PRISMA_URL ??
    null;

  if (!candidate || candidate.trim().length === 0) {
    return null;
  }

  return candidate.trim();
}

export function isNeonConfigured(): boolean {
  return getNeonDatabaseUrl() !== null;
}

export function isBlobConfigured(): boolean {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  return typeof token === "string" && token.trim().length > 0;
}

export function isSupabaseLegacyConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
  );
}
