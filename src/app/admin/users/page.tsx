import Link from "next/link";
import { ArrowLeft, ArrowRight, ShieldCheck, Users } from "lucide-react";
import { enforceAdminPageAccess } from "@/app/admin/_auth";
import { AdminUsersFilterBar } from "@/components/admin/admin-users-filter-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { parseAdminUserQuery } from "@/domain/admin/schemas";
import type { AdminUserListQuery } from "@/domain/admin/types";
import { PlatformAdminService } from "@/services/platform-admin.service";

export const dynamic = "force-dynamic";

function buildUserPageHref(query: AdminUserListQuery, page: number): string {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.classification !== "all") params.set("classification", query.classification);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/admin/users?${qs}` : "/admin/users";
}

function formatDate(iso: string): string {
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium" }).format(new Date(iso));
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { supabase, profile } = await enforceAdminPageAccess("/admin/users");
  const resolvedParams = await searchParams;
  const query = parseAdminUserQuery(resolvedParams);
  const result = await PlatformAdminService.listUsers(supabase, profile, query);

  const hasFilters = Boolean(query.search) || query.classification !== "all";

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-3 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Accounts & roles</p>
          <h1 className="mt-2 text-3xl leading-tight sm:text-4xl">Vendors, Customers & Admins</h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
            Read-only account directory showing workspace memberships and platform-admin badges.
            Privilege flags remain locked at the database trigger layer.
          </p>
        </div>
        <Badge variant="outline" className="self-start bg-white sm:self-auto">
          {result.total} {result.total === 1 ? "account" : "accounts"}
        </Badge>
      </header>

      <AdminUsersFilterBar query={query} />

      {result.items.length === 0 ? (
        <Card>
          <CardHeader className="items-center text-center">
            <span className="mb-2 flex h-11 w-11 items-center justify-center rounded-xl bg-accent text-primary">
              <Users className="h-5 w-5" aria-hidden="true" />
            </span>
            <CardTitle className="text-xl">
              {hasFilters ? "No accounts match your filter" : "No accounts found"}
            </CardTitle>
            <CardDescription className="max-w-md leading-6">
              {hasFilters
                ? "Try clearing the search query or choosing another account classification."
                : "Registered customer and vendor profiles will appear here."}
            </CardDescription>
            {hasFilters ? (
              <div className="pt-2">
                <Link href="/admin/users">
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
            {result.items.map((account) => {
              const isVendor = account.memberships.length > 0;
              return (
                <Card key={account.id}>
                  <CardContent className="flex flex-col gap-4 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate font-medium text-foreground">
                          {account.fullName || account.email}
                        </h2>
                        {account.isPlatformAdmin ? (
                          <Badge variant="default">
                            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
                            Platform Super Admin
                          </Badge>
                        ) : isVendor ? (
                          <Badge variant="secondary">Vendor team member</Badge>
                        ) : (
                          <Badge variant="outline">Customer profile</Badge>
                        )}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {account.email} · ID <span className="font-mono">{account.id.slice(0, 8)}</span>{" "}
                        · Joined {formatDate(account.createdAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {account.memberships.length === 0 ? (
                        <span className="text-xs text-muted-foreground">No store memberships</span>
                      ) : (
                        account.memberships.map((m) => (
                          <Link key={`${account.id}-${m.tenantId}`} href={`/admin/tenants/${m.tenantId}`}>
                            <Badge variant="outline" className="bg-white hover:bg-secondary/50">
                              {m.tenantName} ({m.role})
                            </Badge>
                          </Link>
                        ))
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {result.totalPages > 1 ? (
            <nav
              aria-label="Users pagination"
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-white px-4 py-3 text-xs text-muted-foreground"
            >
              <span>
                Page {result.page} of {result.totalPages} ({result.total} total)
              </span>
              <div className="flex items-center gap-2">
                {result.page > 1 ? (
                  <Link href={buildUserPageHref(query, result.page - 1)}>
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
                  <Link href={buildUserPageHref(query, result.page + 1)}>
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
