import "server-only";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { AppError } from "@/domain/common/errors";
import { cartSessionTokenSchema } from "@/domain/commerce/schemas";
import { tenantSlugSchema } from "@/domain/tenant/schemas";

export function cartCookieName(rawSlug: string): string {
  const parsed = tenantSlugSchema.safeParse(rawSlug);
  if (!parsed.success) throw new AppError("VALIDATION_ERROR", "Invalid store");
  return `store_cart_${parsed.data}`;
}

export async function readCartSessionToken(slug: string): Promise<string | null> {
  const jar = await cookies();
  const value = jar.get(cartCookieName(slug))?.value;
  const parsed = cartSessionTokenSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export async function getOrCreateCartSessionToken(slug: string): Promise<string> {
  const name = cartCookieName(slug);
  const jar = await cookies();
  const existing = cartSessionTokenSchema.safeParse(jar.get(name)?.value);
  if (existing.success) return existing.data;

  const token = randomBytes(32).toString("base64url");
  jar.set(name, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: `/store/${slug}`,
    maxAge: 60 * 60 * 24 * 30,
  });
  return token;
}
