import "server-only";
import { createClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env.server";

/**
 * Privileged Supabase service-role client that bypasses RLS.
 * STRICTLY FORBIDDEN in client components and ordinary dashboard queries.
 * Reserved exclusively for verified webhooks, system maintenance, and integration tests.
 */
export function createAdminSupabaseClient() {
  const env = getServerEnv();
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
