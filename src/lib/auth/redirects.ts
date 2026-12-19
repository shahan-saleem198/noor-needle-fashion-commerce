/**
 * Ensures post-auth redirects stay on relative same-origin paths inside the app
 * and blocks protocol-relative URLs, backslashes, or control characters.
 */
export function sanitizeRedirectPath(rawPath?: string | null, fallback = "/onboarding"): string {
  if (!rawPath) return fallback;
  const trimmed = rawPath.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    /[\r\n\0]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}
