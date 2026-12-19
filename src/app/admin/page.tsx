import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CreditCard,
  Lock,
  Package,
  ScrollText,
  ShieldAlert,
  Store,
  Users,
} from "lucide-react";
import { enforceAdminPageAccess } from "@/app/admin/_auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { TenantStatus } from "@/domain/tenant/types";
import { PlatformAdminService } from "@/services/platform-admin.service";

export const dynamic = "force-dynamic";

function statusBadgeVariant(status: TenantStatus): "default" | "secondary" | "destructive" {
  if (status === "active") return "default";
  if (status === "suspended") return "destructive";
  return "secondary";
}

export default async function AdminOverviewPage() {
  const { supabase, profile } = await enforceAdminPageAccess("/admin");
  const overview = await PlatformAdminService.getPlatformOverview(supabase, profile);

  return (
    <div className="space-y-7 sm:space-y-9">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Platform governance</p>
          <h1 className="mt-2 text-3xl leading-tight sm:text-4xl">Platform Overview</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
            Live multi-tenant telemetry across SHAHCART brand workspaces, accounts, plans, and
            enforced database security boundaries.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/tenants">
            <Button size="sm" variant="outline" className="bg-white">
              Inspect stores
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </Link>
          <Link href="/admin/config">
            <Button size="sm">System configuration</Button>
          </Link>
        </div>
      </header>

      <section aria-label="Platform key metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>Registered stores</CardDescription>
              <Store className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <CardTitle className="font-editorial text-3xl">{overview.tenants.total}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {overview.tenants.active} active · {overview.tenants.suspended} suspended ·{" "}
            {overview.tenants.archived} archived
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>Platform accounts</CardDescription>
              <Users className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <CardTitle className="font-editorial text-3xl">{overview.users.totalProfiles}</CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {overview.users.vendorMembers} vendor members · {overview.users.customerOnlyProfiles}{" "}
            customer profiles · {overview.users.platformAdmins} super admin
            {overview.users.platformAdmins === 1 ? "" : "s"}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>Store memberships</CardDescription>
              <CreditCard className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <CardTitle className="font-editorial text-3xl">
              {overview.users.totalMemberships}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {overview.users.roleBreakdown.owner} owners · {overview.users.roleBreakdown.admin} admins
            · {overview.users.roleBreakdown.merchandiser} merchandisers ·{" "}
            {overview.users.roleBreakdown.support} support
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardDescription>Plan distribution</CardDescription>
              <BarChart3 className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <CardTitle className="font-editorial text-3xl">
              {overview.tenants.byPlan.starter +
                overview.tenants.byPlan.growth +
                overview.tenants.byPlan.enterprise}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            {overview.tenants.byPlan.starter} starter · {overview.tenants.byPlan.growth} growth ·{" "}
            {overview.tenants.byPlan.enterprise} enterprise
          </CardContent>
        </Card>
      </section>

      <section aria-label="Platform analytics and database boundaries" className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Package className="h-4 w-4 text-primary" aria-hidden="true" />
                <CardTitle className="text-xl">Catalog visibility across stores</CardTitle>
              </div>
              <Badge
                variant={overview.catalogAnalytics.status === "ready" ? "default" : "secondary"}
              >
                {overview.catalogAnalytics.status === "ready" ? "Live RLS" : "Unavailable"}
              </Badge>
            </div>
            <CardDescription>
              Read strictly under your verified session from migration 0006 policies.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {overview.catalogAnalytics.status === "ready" ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-border bg-secondary/25 p-4">
                    <p className="text-xs text-muted-foreground">Public active products</p>
                    <p className="mt-1 font-editorial text-2xl text-foreground">
                      {overview.catalogAnalytics.data.publicActiveProducts}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-secondary/25 p-4">
                    <p className="text-xs text-muted-foreground">Public active collections</p>
                    <p className="mt-1 font-editorial text-2xl text-foreground">
                      {overview.catalogAnalytics.data.publicActiveCollections}
                    </p>
                  </div>
                </div>
                <p className="text-xs leading-5 text-muted-foreground">
                  {overview.catalogAnalytics.data.note}
                </p>
              </div>
            ) : (
              <p className="rounded-xl border border-border bg-secondary/25 p-4 text-xs leading-5 text-muted-foreground">
                {overview.catalogAnalytics.reason}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
                <CardTitle className="text-xl">Cross-tenant order analytics</CardTitle>
              </div>
              <Badge variant="outline">Blocked by RLS</Badge>
            </div>
            <CardDescription>
              SHAHCART isolates merchant order tables unless an approved platform RPC exists.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="rounded-xl border border-border bg-secondary/25 p-4 text-xs leading-5 text-muted-foreground">
              {overview.orderAnalytics.status === "blocked" ? (
                <>
                  <p className="font-semibold text-foreground">
                    Dependency: migration {overview.orderAnalytics.dependency}
                  </p>
                  <p className="mt-1">{overview.orderAnalytics.reason}</p>
                </>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">
              No service-role bypass or fabricated revenue totals are used on this console.
            </p>
          </CardContent>
        </Card>
      </section>

      <section aria-label="Recent stores and currency breakdown" className="grid gap-6 lg:grid-cols-[1.35fr_0.65fr]">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-4">
            <div>
              <CardTitle className="text-xl">Recent stores</CardTitle>
              <CardDescription>Latest workspaces registered across the platform.</CardDescription>
            </div>
            <Link href="/admin/tenants">
              <Button size="sm" variant="outline" className="bg-white">
                View all ({overview.tenants.total})
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {overview.tenants.recentTenants.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                No stores have been registered on this environment yet.
              </div>
            ) : (
              <div className="divide-y divide-border">
                {overview.tenants.recentTenants.map((tenant) => (
                  <div
                    key={tenant.id}
                    className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="truncate font-medium text-foreground">{tenant.name}</span>
                        <Badge variant={statusBadgeVariant(tenant.status)} className="capitalize">
                          {tenant.status}
                        </Badge>
                        <Badge variant="outline" className="capitalize">
                          {tenant.plan_tier}
                        </Badge>
                      </div>
                      <p className="mt-1 truncate text-xs text-muted-foreground">
                        /{tenant.slug} · {tenant.currency}
                        {tenant.custom_domain ? ` · ${tenant.custom_domain}` : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {tenant.status === "active" ? (
                        <Link href={`/store/${tenant.slug}`}>
                          <Button size="sm" variant="ghost">
                            Storefront
                          </Button>
                        </Link>
                      ) : null}
                      <Link href={`/admin/tenants/${tenant.id}`}>
                        <Button size="sm" variant="outline" className="bg-white">
                          Details
                        </Button>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Currencies & domains</CardTitle>
              <CardDescription>
                {overview.tenants.domainVerified} store
                {overview.tenants.domainVerified === 1 ? "" : "s"} with verified custom domains.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {overview.tenants.byCurrency.length === 0 ? (
                <p className="text-xs text-muted-foreground">No store currencies recorded yet.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {overview.tenants.byCurrency.map((entry) => (
                    <Badge key={entry.currency} variant="secondary" className="px-3 py-1.5 text-xs">
                      {entry.currency}: {entry.count}
                    </Badge>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-xl">Blocked write capabilities</CardTitle>
              <CardDescription>Transparent schema and privilege status.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs leading-5 text-muted-foreground">
              <div className="flex items-start gap-2.5 rounded-xl border border-border bg-secondary/25 p-3">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-foreground">Tenant suspension / reactivation</p>
                  <p className="mt-0.5">{overview.suspensionCapability.reason}</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5 rounded-xl border border-border bg-secondary/25 p-3">
                <ScrollText className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <div>
                  <p className="font-semibold text-foreground">Platform audit log</p>
                  <p className="mt-0.5">{overview.auditCapability.reason}</p>
                  <Link href="/admin/audit" className="mt-1.5 inline-block font-medium text-primary underline">
                    Inspect audit readiness
                  </Link>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
