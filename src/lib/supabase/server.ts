import "server-only";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getPublicEnv } from "@/lib/env";
import { isNeonConfigured } from "@/lib/neon/config";
import { createNeonCompatClient } from "@/lib/neon/compat-client";

/**
 * Returns the active database + auth client.
 * Uses Neon PostgreSQL (via @neondatabase/serverless) whenever DATABASE_URL / POSTGRES_URL
 * is configured, and falls back to legacy Supabase SSR client if only Supabase env vars exist.
 */
export async function createServerSupabaseClient() {
  const cookieStore = await cookies();

  if (isNeonConfigured()) {
    return createNeonCompatClient({
      cookies: {
        get: (name) => cookieStore.get(name)?.value,
        set: (name, value, options) => {
          try {
            cookieStore.set(name, value, options);
          } catch {
            // Setting cookies from a Server Component is a no-op.
          }
        },
        delete: (name) => {
          try {
            cookieStore.delete(name);
          } catch {
            // Deleting cookies from a Server Component is a no-op.
          }
        },
      },
    });
  }

  const env = getPublicEnv();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component where setting cookies is a no-op;
          // middleware handles session cookie refresh.
        }
      },
    },
  });
}
