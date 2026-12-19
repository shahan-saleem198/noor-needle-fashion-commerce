import { neon } from "@neondatabase/serverless";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";
import { parsePublicEnv, type PublicEnv } from "@/lib/env";
import { getNeonDatabaseUrl, SESSION_COOKIE_NAME } from "@/lib/neon/config";
import { sha256Hex } from "@/lib/neon/crypto";

const PROTECTED_PREFIXES = ["/onboarding", "/dashboard", "/account", "/admin"];
const AUTH_PREFIXES = ["/login", "/signup"];

/**
 * Extracts a candidate tenant slug only from server-inspected URL path or subdomain.
 * Any client-supplied x-tenant-* headers are stripped before forwarding.
 */
function resolveCandidateTenantSlug(request: NextRequest, rootDomain: string): string | null {
  const pathname = request.nextUrl.pathname;
  const dashboardMatch = /^\/dashboard\/([a-z0-9][a-z0-9-]{1,46}[a-z0-9])(?:\/|$)/.exec(pathname);
  if (dashboardMatch?.[1]) {
    return dashboardMatch[1];
  }

  const host = (request.headers.get("host") ?? "").toLowerCase();
  const normalizedRoot = rootDomain.toLowerCase();
  if (host && normalizedRoot && host !== normalizedRoot && host.endsWith(`.${normalizedRoot}`)) {
    const subdomain = host.slice(0, -(normalizedRoot.length + 1));
    if (/^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$/.test(subdomain) && subdomain !== "www") {
      return subdomain;
    }
  }

  return null;
}

function tryReadPublicEnv(): PublicEnv | null {
  try {
    return parsePublicEnv();
  } catch {
    return null;
  }
}

async function verifyNeonSession(request: NextRequest, dbUrl: string): Promise<boolean> {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  if (!token || token.length < 32) {
    return false;
  }
  try {
    const sqlClient = neon(dbUrl);
    const tokenHash = await sha256Hex(token);
    const rows = (await sqlClient.query(
      `SELECT 1 AS ok FROM public.app_sessions WHERE token_hash = $1 AND expires_at > now() LIMIT 1`,
      [tokenHash],
    )) as Record<string, unknown>[];
    return rows.length > 0;
  } catch {
    return false;
  }
}

export async function updateSession(request: NextRequest) {
  const neonUrl = getNeonDatabaseUrl();
  const env = neonUrl ? null : tryReadPublicEnv();
  const rootDomain = env?.NEXT_PUBLIC_ROOT_DOMAIN ?? process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "";

  // Strip untrusted client-supplied tenant headers before forwarding downstream
  const sanitizedHeaders = new Headers(request.headers);
  for (const key of Array.from(sanitizedHeaders.keys())) {
    if (key.toLowerCase().startsWith("x-tenant-")) {
      sanitizedHeaders.delete(key);
    }
  }

  const candidateSlug = resolveCandidateTenantSlug(request, rootDomain);
  if (candidateSlug) {
    sanitizedHeaders.set("x-tenant-candidate-slug", candidateSlug);
  }

  let response = NextResponse.next({
    request: { headers: sanitizedHeaders },
  });

  const pathname = request.nextUrl.pathname;
  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  const isAuthPage = AUTH_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  // Primary mode: Neon PostgreSQL + HttpOnly session cookie
  if (neonUrl) {
    const isAuthenticated = await verifyNeonSession(request, neonUrl);

    if (isProtected && !isAuthenticated) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("redirectTo", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (isAuthPage && isAuthenticated) {
      const safeTarget = sanitizeRedirectPath(
        request.nextUrl.searchParams.get("redirectTo"),
        "/onboarding",
      );
      const targetUrl = request.nextUrl.clone();
      const [targetPath, targetSearch] = safeTarget.split("?");
      targetUrl.pathname = targetPath || "/onboarding";
      targetUrl.search = targetSearch ? `?${targetSearch}` : "";
      return NextResponse.redirect(targetUrl);
    }

    return response;
  }

  // Unconfigured mode: keep public routes live and fail closed on protected routes
  if (!env) {
    if (isProtected) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("redirectTo", pathname);
      loginUrl.searchParams.set(
        "error",
        "Authentication service is not configured yet. Please complete backend setup.",
      );
      return NextResponse.redirect(loginUrl);
    }
    return response;
  }

  // Legacy Supabase SSR mode
  const supabase = createServerClient(
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({
            request: { headers: sanitizedHeaders },
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  let user = null;
  try {
    const result = await supabase.auth.getUser();
    user = result.data.user;
  } catch {
    user = null;
  }

  if (isProtected && !user) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("redirectTo", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAuthPage && user) {
    const safeTarget = sanitizeRedirectPath(
      request.nextUrl.searchParams.get("redirectTo"),
      "/onboarding",
    );
    const targetUrl = request.nextUrl.clone();
    const [targetPath, targetSearch] = safeTarget.split("?");
    targetUrl.pathname = targetPath || "/onboarding";
    targetUrl.search = targetSearch ? `?${targetSearch}` : "";
    return NextResponse.redirect(targetUrl);
  }

  return response;
}
