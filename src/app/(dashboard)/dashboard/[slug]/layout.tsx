import { notFound, redirect } from "next/navigation";
import { WorkspaceShell } from "@/components/dashboard/workspace-shell";
import { AppError } from "@/domain/common/errors";
import { requireTenantContext } from "@/lib/auth/tenant-context";

export const dynamic = "force-dynamic";

interface DashboardLayoutProps {
  children: React.ReactNode;
  params: Promise<{ slug: string }>;
}

export default async function DashboardLayout({ children, params }: DashboardLayoutProps) {
  const { slug } = await params;

  let context;
  try {
    context = await requireTenantContext(slug);
  } catch (err) {
    if (err instanceof AppError) {
      if (err.code === "UNAUTHORIZED") {
        redirect(`/login?redirectTo=${encodeURIComponent(`/dashboard/${slug}`)}`);
      }
      if (err.code === "NOT_FOUND" || err.code === "FORBIDDEN") {
        notFound();
      }
    }
    throw err;
  }

  return (
    <WorkspaceShell
      tenant={context.tenant}
      role={context.role}
      userEmail={context.user.email ?? ""}
    >
      {children}
    </WorkspaceShell>
  );
}
