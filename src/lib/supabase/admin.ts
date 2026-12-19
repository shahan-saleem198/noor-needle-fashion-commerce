import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerEnv } from "@/lib/env.server";
import { isNeonConfigured } from "@/lib/neon/config";
import { createNeonCompatClient } from "@/lib/neon/compat-client";

/**
 * Privileged database client for verified webhooks and system maintenance.
 * Uses Neon PostgreSQL directly when DATABASE_URL / POSTGRES_URL is configured.
 */
export function createAdminSupabaseClient(): SupabaseClient {
  if (isNeonConfigured()) {
    // Callers using legacy sync factory expect a SupabaseClient; return lazy async proxy for Neon.
    let promised: Promise<SupabaseClient> | null = null;
    const getClient = () => {
      if (!promised) {
        promised = createNeonCompatClient({ isAdmin: true });
      }
      return promised;
    };
    return new Proxy({} as SupabaseClient, {
      get(_target, prop) {
        if (prop === "from") {
          return (table: string) => {
            const chain: Record<string, unknown> = {};
            const ops: Array<{ method: string; args: unknown[] }> = [];
            const proxy: Record<string, unknown> = new Proxy(chain, {
              get(_t, method) {
                if (method === "then") {
                  return (onF: (v: unknown) => unknown, onR: (e: unknown) => unknown) =>
                    getClient()
                      .then((c) => {
                        let q: unknown = c.from(table);
                        for (const op of ops) {
                          q = (q as Record<string, (...a: unknown[]) => unknown>)[op.method]?.(...op.args);
                        }
                        return q;
                      })
                      .then(onF, onR);
                }
                return (...args: unknown[]) => {
                  ops.push({ method: String(method), args });
                  return proxy;
                };
              },
            });
            return proxy;
          };
        }
        if (prop === "rpc") {
          return async (name: string, args?: Record<string, unknown>) => {
            const c = await getClient();
            return c.rpc(name, args);
          };
        }
        return undefined;
      },
    });
  }

  const env = getServerEnv();
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}
