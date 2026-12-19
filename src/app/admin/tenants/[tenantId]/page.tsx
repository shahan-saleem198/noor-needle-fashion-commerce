import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ExternalLink,
  Globe,
  Lock,
  Package,
  ShieldAlert,
  Store,
  Users,
} from "lucide-react";
import { enforceAdminPageAccess } from "@/app/admin/_auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AppError } from "@/domain/common/errors";
import { resolveStoreBranding } from "@/domain/tenant/branding";
import type { TenantStatus } from "@/domain/tenant/types";
import { PlatformAdminService } from "@/services/platform-admin.service";

export const dynamic = "force-dynamic";

function statusBadgeVariant(status: TenantStatus): "default" | "secondary" | "destructive" {
  if (status === "active") return "default";
  if (status === "suspended") return "destructive";
  return "secondary";
}

function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(iso));
}

export default async function AdminTenantDetailPage({
  params,
}: {
  params: Promise<{ tenantId: string }>;
}) {
  const { tenantId } = await params;
  const { supabase, profile } = await enforceAdminPageAccess(`/admin/tenants/${tenantId}`);

  let detail;
  try {
    detail = await PlatformAdminService.getTenantDetail(supabase, profile, tenantId);
  } catch (err) {
    if (err instanceof AppError && (err.code === "VALIDATION_ERROR" || err.code === "NOT_FOUND")) {
      notFound();
    }
    throw err;
  }

  const { tenant, members, extendedSettings, publicCatalog, orderVisibility, statusTransitionCapability } =
    detail;
  const theme = resolveStoreBranding(tenant.theme_config);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/admin/tenants">
          <Button size="sm" variant="ghost">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            All stores
          </Button>
        </Link>
        {tenant.status === "active" ? (
          <Link href={`/store/${tenant.slug}`}>
            <Button size="sm" variant="outline" className="bg-white">
              Open public storefront
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </Link>
        ) : null}
      </div>

      <header className="border-b border-border pb-6">
        <p className="eyebrow">Store inspection</p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl leading-tight sm:text-4xl">{tenant.name}</h1>
          <Badge variant={statusBadgeVariant(tenant.status)} className="capitalize">
            {tenant.status}
          </Badge>
          <Badge variant="outline" className="capitalize">
            {tenant.plan_tier} plan
          </Badge>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          /{tenant.slug} · ID <span className="font-mono">{tenant.id}</span> · Created{" "}
          {formatDateTime(tenant.created_at)}
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Store className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle className="text-xl">Store identity & configuration</CardTitle>
            </div>
            <CardDescription>Verified tenant columns from migration 0002.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-border bg-secondary/20 p-4">
              <div>
                <p className="text-xs text-muted-foreground">Slug</p>
                <p className="mt-0.5 font-medium text-foreground">/{tenant.slug}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Base currency</p>
                <p className="mt-0.5 font-medium text-foreground">{tenant.currency}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Plan tier</p>
                <p className="mt-0.5 font-medium capitalize text-foreground">{tenant.plan_tier}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">Theme preset</p>
                <p className="mt-0.5 font-medium capitalize text-foreground">{theme.presetId}</p>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-border p-3.5">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>Custom domain</span>
              </div>
              <span className="text-xs font-medium text-foreground">
                {tenant.custom_domain
                  ? `${tenant.custom_domain} (${tenant.domain_verified ? "Verified" : "Pending DNS verification"})`
                  : "Not configured"}
              </span>
            </div>

            <div className="rounded-xl border border-border bg-secondary/20 p-3.5 text-xs text-muted-foreground">
              {extendedSettings.available ? (
                extendedSettings.record ? (
                  <div className="space-y-1">
                    <p className="font-semibold text-foreground">Extended store_settings record</p>
                    <p>Tagline: {String(extendedSettings.record.tagline ?? "—")}</p>
                    <p>Country: {String(extendedSettings.record.country_code ?? "—")}</p>
                    <p>Support email: {String(extendedSettings.record.support_email ?? "—")}</p>
                  </div>
                ) : (
                  <p>Extended settings table exists, but no record is saved for this tenant.</p>
                )
              ) : (
                <p>
                  Extended store profile table unavailable (blocked by unapproved migration{" "}
                  {extendedSettings.blockedBy}).
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-4 w-4 text-primary" aria-hidden="true" />
                <CardTitle className="text-xl">Suspension & plan controls</CardTitle>
              </div>
              <Badge variant="outline">Read-only</Badge>
            </div>
            <CardDescription>
              Platform governance controls are gated strictly by active PostgreSQL column grants.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl border border-border bg-secondary/25 p-4 text-xs leading-5 text-muted-foreground">
              <p className="font-semibold text-foreground">
                Blocked by migration {statusTransitionCapability.blockedBy}
              </p>
              <p className="mt-1">{statusTransitionCapability.reason}</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="destructive" disabled aria-disabled="true">
                Suspend store (migration required)
              </Button>
              <Button size="sm" variant="outline" className="bg-white" disabled aria-disabled="true">
                Reactivate store (migration required)
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Package className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle className="text-xl">Public catalog snapshot</CardTitle>
            </div>
            <CardDescription>Active catalog count visible under current RLS.</CardDescription>
          </CardHeader>
          <CardContent>
            {publicCatalog.status === "ready" ? (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl border border-border bg-secondary/20 p-4">
                  <p className="text-xs text-muted-foreground">Active products</p>
                  <p className="mt-1 font-editorial text-2xl text-foreground">
                    {publicCatalog.data.activeProducts}
                  </p>
                </div>
                <div className="rounded-xl border border-border bg-secondary/20 p-4">
                  <p className="text-xs text-muted-foreground">Active collections</p>
                  <p className="mt-1 font-editorial text-2xl text-foreground">
                    {publicCatalog.data.activeCollections}
                  </p>
                </div>
              </div>
            ) : (
              <p className="rounded-xl border border-border bg-secondary/25 p-4 text-xs text-muted-foreground">
                {publicCatalog.reason}
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
                <CardTitle className="text-xl">Store order & revenue telemetry</CardTitle>
              </div>
              <Badge variant="outline">Blocked by RLS</Badge>
            </div>
            <CardDescription>Tenant-private order records remain strictly isolated.</CardDescription>
          </CardHeader>
          <CardContent>
            <p className="rounded-xl border border-border bg-secondary/25 p-4 text-xs leading-5 text-muted-foreground">
              {orderVisibility.reason}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Users className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle className="text-xl">Workspace team & roles</CardTitle>
            </div>
            <CardDescription>
              Read-only view of tenant_memberships for this workspace.
            </CardDescription>
          </div>
          <Badge variant="secondary">
            {members.length} {members.length === 1 ? "member" : "members"}
          </Badge>
        </CardHeader>
        <CardContent>
          {members.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              No memberships found for this workspace.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {members.map((member) => (
                <div
                  key={member.id}
                  className="flex flex-col gap-2 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {member.profile.full_name ?? member.profile.email}
                    </p>
                    <p className="truncate text-xs text-muted-foreground">{member.profile.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge
                      variant={member.role === "owner" ? "default" : "outline"}
                      className="capitalize"
                    >
                      {member.role}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      Added {formatDateTime(member.created_at)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
