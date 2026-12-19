import { redirect } from "next/navigation";
import { AccountShell } from "@/components/account/account-shell";
import { AppError } from "@/domain/common/errors";
import { requireAuthenticatedUser } from "@/lib/auth/tenant-context";
import { ProfileService } from "@/services/profile.service";

export const dynamic = "force-dynamic";

export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  let auth;
  try {
    auth = await requireAuthenticatedUser();
  } catch (error) {
    if (error instanceof AppError && error.code === "UNAUTHORIZED") {
      redirect("/login?redirectTo=/account");
    }
    throw error;
  }

  const profile = await ProfileService.getMyProfile(auth.supabase, auth.user.id).catch(() => null);

  return (
    <AccountShell
      userEmail={auth.user.email ?? ""}
      fullName={profile?.full_name ?? null}
    >
      {children}
    </AccountShell>
  );
}
