import Link from "next/link";
import { Lock, ShieldCheck, Store } from "lucide-react";
import { signOutAction } from "@/app/(auth)/actions";
import { AdminNav } from "@/components/admin/admin-nav";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface AdminShellProps {
  adminEmail: string;
  adminName: string | null;
  children: React.ReactNode;
}

export function AdminShell({ adminEmail, adminName, children }: AdminShellProps) {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b border-border/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex min-h-[4.5rem] max-w-[1500px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-9">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground">
              <ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="truncate font-editorial text-xl leading-none text-foreground">
                  SHAHCART Platform
                </span>
                <Badge variant="default">Super Admin</Badge>
              </div>
              <p className="mt-1 truncate text-xs text-muted-foreground">
                Multi-tenant governance & platform operations
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="hidden max-w-56 truncate text-xs text-muted-foreground lg:block">
              {adminName ? `${adminName} · ${adminEmail}` : adminEmail}
            </span>
            <Link href="/onboarding">
              <Button size="sm" variant="outline" className="hidden bg-white sm:inline-flex">
                Workspaces
              </Button>
              <Button
                size="icon"
                variant="outline"
                className="bg-white sm:hidden"
                aria-label="Open workspaces"
              >
                <Store className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
            <form action={signOutAction}>
              <Button size="sm" variant="ghost" type="submit" className="px-2 sm:px-3">
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1500px] grid-cols-1 gap-5 px-4 py-5 sm:px-6 sm:py-7 md:grid-cols-[220px_minmax(0,1fr)] lg:gap-9 lg:px-9 lg:py-9">
        <aside className="hidden md:block">
          <div className="sticky top-24 space-y-1">
            <p className="eyebrow mb-3 px-3.5">Platform Admin</p>
            <AdminNav layout="sidebar" />
            <div className="mt-8 rounded-xl border border-border bg-white p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-foreground">
                <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
                RLS-enforced session
              </div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                All platform views query with your verified administrator session under PostgreSQL
                RLS. Tenant roles do not elevate here.
              </p>
            </div>
          </div>
        </aside>

        <div className="min-w-0">
          <details className="group mb-5 rounded-xl border border-border bg-white md:hidden">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                Platform admin menu
              </span>
              <span
                className="text-muted-foreground transition-transform group-open:rotate-180"
                aria-hidden="true"
              >
                ⌄
              </span>
            </summary>
            <AdminNav layout="mobile" />
          </details>
          <main className="min-w-0">{children}</main>
        </div>
      </div>
    </div>
  );
}
