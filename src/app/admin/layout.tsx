import { AdminShell } from "@/components/admin/admin-shell";
import { enforceAdminPageAccess } from "@/app/admin/_auth";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const { profile, user } = await enforceAdminPageAccess("/admin");

  return (
    <AdminShell
      adminEmail={profile.email || user.email || ""}
      adminName={profile.full_name}
    >
      {children}
    </AdminShell>
  );
}
