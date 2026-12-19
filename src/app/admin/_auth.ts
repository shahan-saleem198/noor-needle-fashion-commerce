import { notFound, redirect } from "next/navigation";
import { AppError } from "@/domain/common/errors";
import { requirePlatformAdmin, type PlatformAdminContext } from "@/lib/auth/tenant-context";

/**
 * Shared server-side guard for every /admin layout and page.
 * Unauthenticated users redirect to login; authenticated non-admins fail closed
 * with 404 without revealing platform administration internals.
 */
export async function enforceAdminPageAccess(redirectPath = "/admin"): Promise<PlatformAdminContext> {
  try {
    return await requirePlatformAdmin();
  } catch (err) {
    if (err instanceof AppError) {
      if (err.code === "UNAUTHORIZED") {
        redirect(`/login?redirectTo=${encodeURIComponent(redirectPath)}`);
      }
      if (err.code === "FORBIDDEN" || err.code === "NOT_FOUND") {
        notFound();
      }
    }
    throw err;
  }
}
