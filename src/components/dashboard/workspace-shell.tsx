import Link from "next/link";
import { ClipboardList, Layers, LayoutDashboard, Package, Shield, Store, Users } from "lucide-react";
import { signOutAction } from "@/app/(auth)/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { Tenant, TenantRole } from "@/domain/tenant/types";

interface WorkspaceShellProps {
  tenant: Tenant;
  role: TenantRole;
  userEmail: string;
  children: React.ReactNode;
}

export function WorkspaceShell({ tenant, role, userEmail, children }: WorkspaceShellProps) {
  const overviewHref = `/dashboard/${tenant.slug}`;
  const teamHref = `/dashboard/${tenant.slug}/team`;
  const productsHref = `/dashboard/${tenant.slug}/products`;
  const collectionsHref = `/dashboard/${tenant.slug}/collections`;
  const ordersHref = `/dashboard/${tenant.slug}/orders`;
  const canManageOrders = role === "owner" || role === "admin" || role === "merchandiser" || role === "support";
  const navClass = "flex min-h-11 items-center gap-3 rounded-lg px-3.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground";

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-20 border-b border-border/80 bg-white/90 backdrop-blur">
        <div className="mx-auto flex min-h-[4.5rem] max-w-[1500px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-9">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary text-primary-foreground"><Store className="h-[18px] w-[18px]" aria-hidden="true" /></span>
            <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><span className="truncate font-editorial text-xl leading-none text-foreground">{tenant.name}</span><Badge variant="secondary" className="capitalize">{role}</Badge></div><p className="mt-1 truncate text-xs text-muted-foreground">/{tenant.slug}</p></div>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="hidden max-w-48 truncate text-xs text-muted-foreground lg:block">{userEmail}</span>
            <Link href="/onboarding"><Button size="sm" variant="outline" className="hidden bg-white sm:inline-flex">Switch workspace</Button><Button size="icon" variant="outline" className="bg-white sm:hidden" aria-label="Switch workspace"><Store className="h-4 w-4" aria-hidden="true" /></Button></Link>
            <form action={signOutAction}><Button size="sm" variant="ghost" type="submit" className="px-2 sm:px-3">Sign out</Button></form>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-[1500px] gap-5 px-4 py-5 sm:px-6 sm:py-7 md:grid-cols-[210px_minmax(0,1fr)] lg:gap-9 lg:px-9 lg:py-9">
        <aside className="hidden md:block"><div className="sticky top-24 space-y-1">
          <p className="eyebrow mb-3 px-3.5">Workspace</p>
          <Link href={overviewHref} className={navClass}><LayoutDashboard className="h-4 w-4" aria-hidden="true" />Overview</Link>
          <Link href={productsHref} className={navClass}><Package className="h-4 w-4" aria-hidden="true" />Products</Link>
          <Link href={collectionsHref} className={navClass}><Layers className="h-4 w-4" aria-hidden="true" />Collections</Link>
          {canManageOrders ? <Link href={ordersHref} className={navClass}><ClipboardList className="h-4 w-4" aria-hidden="true" />Orders</Link> : null}
          <Link href={teamHref} className={navClass}><Users className="h-4 w-4" aria-hidden="true" />Team &amp; roles</Link>
          <div className="mt-8 rounded-xl border border-border bg-white p-4"><div className="flex items-center gap-2 text-xs font-semibold text-foreground"><Shield className="h-4 w-4 text-primary" aria-hidden="true" />Workspace details</div><p className="mt-3 text-[0.68rem] uppercase tracking-[0.13em] text-muted-foreground">Workspace ID</p><p className="mt-1 font-mono text-xs text-foreground">{tenant.id.slice(0, 8)}…</p></div>
        </div></aside>

        <div className="min-w-0">
          <details className="group mb-5 rounded-xl border border-border bg-white md:hidden">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-sm font-medium text-foreground [&::-webkit-details-marker]:hidden"><span className="flex items-center gap-2"><Store className="h-4 w-4 text-primary" aria-hidden="true" />Workspace menu</span><span className="text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true">⌄</span></summary>
            <nav className="grid gap-1 border-t border-border p-2" aria-label="Workspace navigation"><Link href={overviewHref} className={navClass}><LayoutDashboard className="h-4 w-4" aria-hidden="true" />Overview</Link><Link href={productsHref} className={navClass}><Package className="h-4 w-4" aria-hidden="true" />Products</Link><Link href={collectionsHref} className={navClass}><Layers className="h-4 w-4" aria-hidden="true" />Collections</Link>{canManageOrders ? <Link href={ordersHref} className={navClass}><ClipboardList className="h-4 w-4" aria-hidden="true" />Orders</Link> : null}<Link href={teamHref} className={navClass}><Users className="h-4 w-4" aria-hidden="true" />Team &amp; roles</Link></nav>
          </details>
          <main className="min-w-0">{children}</main>
        </div>
      </div>
    </div>
  );
}
