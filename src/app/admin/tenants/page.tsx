import Link from "next/link";
import { ArrowLeft, ArrowRight, Globe, Store, Users } from "lucide-react";
import { enforceAdminPageAccess } from "@/app/admin/_auth";
import { AdminTenantsFilterBar } from "@/components/admin/admin-tenants-filter-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { parseAdminTenantQuery } from "@/domain/admin/schemas";
import type { AdminTenantListQuery } from "@/domain/admin/types";
import type { TenantStatus } from "@/domain/tenant/types";
import { PlatformAdminService } from "@/services/platform-admin.service";

export const dynamic = "force-dynamic";

function buildTenantPageHref(query: AdminTenantListQuery, page: number): string {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.status !== "all") params.set("status", query.status);
  if (query.planTier !== "all") params.set("planTier", query.planTier);
  if (query.sort !== "newest") params.set("sort", query.sort);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/admin/tenants?${qs}` : "/admin/tenants";
}

function statusBadgeVariant(status: TenantStatus): "default" | "secondary" | "destructive" {
  if (status === "active") return "default";
  if (status === "suspended") return "destructive";
  return "secondary";
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(iso));
}

export default async function AdminTenantsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { supabase, profile } = await enforceAdminPageAccess("/admin/tenants");
  const resolvedParams = await searchParams;
  const query = parseAdminTenantQuery(resolvedParams);
  const result = await PlatformAdminService.listTenants(supabase, profile, query);

  const hasFilters =
    Boolean(query.search) ||
    query.status !== "all" ||
    query.planTier !== "all" ||
    query.sort !== "newest";

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Tenants & subscriptions</p>
          <h1 className="mt-2 text-3xl leading-tight sm:text-4xl">Stores & Plan Tiers</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Browse every registered workspace, inspect plan tier and domain status, and review team
            ownership.
          </p>
        </div>
        <Badge variant="outline" className="self-start bg-white sm:self-auto">
          {result.total} {result.total === 1 ? "store" : "stores"}
        </Badge>
      </header>

      <AdminTenantsFilterBar query={query} />

      {result.items.length === 0 ? (
        <Card>
          <CardHeader className="items-center text-center">
            <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
              <Store className="h-5 w-5" aria-hidden="true" />
            </span>
            <CardTitle className="text-xl">
              {hasFilters ? "No stores match your filters" : "No stores registered yet"}
            </CardTitle>
            <CardDescription className="max-w-md leading-6">
              {hasFilters
                ? "Try clearing your search query or adjusting the status and plan tier filters."
                : "New vendor workspaces created during onboarding will appear here automatically."}
            </CardDescription>
            {hasFilters ? (
              <div className="pt-2">
                <Link href="/admin/tenants">
                  <Button size="sm" variant="outline" className="bg-white">
                    Reset filters
                  </Button>
                </Link>
              </div>
            ) : null}
          </CardHeader>
        </Card>
      ) : (
        <div className="space-y-4">
          <div className="grid gap-3">
            {result.items.map(({ tenant, memberCount, ownerCount }) => (
              <Card key={tenant.id} className="transition-shadow hover:shadow-sm">
                <CardContent className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-editorial text-xl text-foreground">{tenant.name}</h2>
                      <Badge variant={statusBadgeVariant(tenant.status)} className="capitalize">
                        {tenant.status}
                      </Badge>
                      <Badge variant="outline" className="capitalize">
                        {tenant.plan_tier} plan
                      </Badge>
                      <Badge variant="secondary">{tenant.currency}</Badge>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span>/{tenant.slug}</span>
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" aria-hidden="true" />
                        {memberCount} member{memberCount === 1 ? "" : "s"} ({ownerCount} owner
                        {ownerCount === 1 ? "" : "s"})
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Globe className="h-3.5 w-3.5" aria-hidden="true" />
                        {tenant.custom_domain
                          ? `${tenant.custom_domain} (${tenant.domain_verified ? "verified" : "unverified"})`
                          : "Platform subdomain only"}
                      </span>
                      <span>Created {formatDate(tenant.created_at)}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {tenant.status === "active" ? (
                      <Link href={`/store/${tenant.slug}`}>
                        <Button size="sm" variant="ghost">
                          Public storefront
                        </Button>
                      </Link>
                    ) : null}
                    <Link href={`/admin/tenants/${tenant.id}`}>
                      <Button size="sm" variant="outline" className="bg-white">
                        Inspect store
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {result.totalPages > 1 ? (
            <nav
              aria-label="Stores pagination"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-white px-4 py-3 text-xs text-muted-foreground"
            >
              <span>
                Page {result.page} of {result.totalPages} ({result.total} total)
              </span>
              <div className="flex items-center gap-2">
                {result.page > 1 ? (
                  <Link href={buildTenantPageHref(query, result.page - 1)}>
                    <Button size="sm" variant="outline" className="bg-white">
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Previous
                    </Button>
                  </Link>
                ) : (
                  <Button size="sm" variant="outline" className="bg-white" disabled>
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Previous
                  </Button>
                )}
                {result.page < result.totalPages ? (
                  <Link href={buildTenantPageHref(query, result.page + 1)}>
                    <Button size="sm" variant="outline" className="bg-white">
                      Next
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </Link>
                ) : (
                  <Button size="sm" variant="outline" className="bg-white" disabled>
                    Next
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </nav>
          ) : null}
        </div>
      )}
    </div>
  );
}
