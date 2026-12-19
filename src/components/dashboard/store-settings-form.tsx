"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { ExternalLink, Globe, Info, Lock, ShieldCheck, Store } from "lucide-react";
import {
  updateStoreProfileAction,
  type SettingsActionState,
} from "@/app/(dashboard)/dashboard/[slug]/settings/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { SUPPORTED_CURRENCIES } from "@/domain/tenant/schemas";
import type { Tenant, TenantRole } from "@/domain/tenant/types";

interface StoreSettingsFormProps {
  tenant: Tenant;
  role: TenantRole;
  canUpdate: boolean;
  canonicalStoreUrl: string;
  extendedSettingsAvailable: boolean;
}

const initialState: SettingsActionState = {};

const CURRENCY_LABELS: Record<(typeof SUPPORTED_CURRENCIES)[number], string> = {
  PKR: "PKR — Pakistani Rupee",
  USD: "USD — US Dollar",
  EUR: "EUR — Euro",
  GBP: "GBP — British Pound",
  CAD: "CAD — Canadian Dollar",
  AED: "AED — UAE Dirham",
  SAR: "SAR — Saudi Riyal",
  AUD: "AUD — Australian Dollar",
};

export function StoreSettingsForm({
  tenant,
  role,
  canUpdate,
  canonicalStoreUrl,
  extendedSettingsAvailable,
}: StoreSettingsFormProps) {
  const [name, setName] = useState(tenant.name);
  const [currency, setCurrency] = useState(tenant.currency.trim().toUpperCase());
  const [dirty, setDirty] = useState(false);

  const [state, formAction, pending] = useActionState(
    async (prev: SettingsActionState, formData: FormData) => {
      const result = await updateStoreProfileAction(tenant.slug, prev, formData);
      if (result.message) {
        setDirty(false);
      }
      return result;
    },
    initialState,
  );

  useEffect(() => {
    if (!dirty) return;
    function onBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const isStoreActive = tenant.status === "active";

  return (
    <div className="space-y-7">
      {!canUpdate ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-xl border border-border bg-secondary/45 px-4 py-3.5 text-sm"
        >
          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <p className="font-medium text-foreground">Read-only store settings</p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Your current workspace role (<span className="capitalize">{role}</span>) can view
              store configuration, while only owners and admins may save changes.
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
        {/* Core Profile Section (Active in deployed schema 0002/0003) */}
        <Card className="min-w-0">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="eyebrow">Core workspace profile</p>
              {dirty ? (
                <span className="text-xs font-medium text-primary">Unsaved changes</span>
              ) : null}
            </div>
            <CardTitle className="text-2xl">Store identity &amp; currency</CardTitle>
            <CardDescription className="leading-6">
              Changes persist directly to your workspace record and update dashboard and storefront
              headers immediately.
            </CardDescription>
          </CardHeader>

          <CardContent>
            <form action={formAction} onChange={() => setDirty(true)} className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="settings-store-name">Store display name</Label>
                <Input
                  id="settings-store-name"
                  name="name"
                  required
                  minLength={2}
                  maxLength={100}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  disabled={!canUpdate || pending}
                  placeholder="Noor & Needle"
                />
                <p className="text-xs text-muted-foreground">
                  2–100 characters displayed across your vendor workspace and storefront.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="settings-store-currency">Store currency</Label>
                <Select
                  id="settings-store-currency"
                  name="currency"
                  value={currency}
                  onChange={(event) => setCurrency(event.target.value)}
                  disabled={!canUpdate || pending}
                  className="bg-white"
                >
                  {SUPPORTED_CURRENCIES.map((code) => (
                    <option key={code} value={code}>
                      {CURRENCY_LABELS[code]}
                    </option>
                  ))}
                  {!SUPPORTED_CURRENCIES.includes(currency as (typeof SUPPORTED_CURRENCIES)[number]) ? (
                    <option value={currency}>{currency}</option>
                  ) : null}
                </Select>
                <p className="text-xs text-muted-foreground">
                  Applied to catalog prices, carts, and new customer orders.
                </p>
              </div>

              <div className="space-y-2 rounded-xl border border-border bg-secondary/30 p-4">
                <div className="flex items-center justify-between gap-2">
                  <Label htmlFor="settings-store-slug">Store slug (immutable)</Label>
                  <Badge variant="outline">Read-only</Badge>
                </div>
                <Input
                  id="settings-store-slug"
                  value={tenant.slug}
                  readOnly
                  disabled
                  className="bg-white/70 font-mono text-xs"
                />
                <p className="text-xs leading-5 text-muted-foreground">
                  Store slugs are locked after creation by migration 0003 column grants to preserve
                  canonical storefront URLs and cart sessions.
                </p>
              </div>

              {state.error ? (
                <p
                  role="alert"
                  className="rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive"
                >
                  {state.error}
                </p>
              ) : null}
              {state.message ? (
                <p
                  role="status"
                  className="rounded-lg border border-border bg-secondary/70 px-3.5 py-3 text-sm text-secondary-foreground"
                >
                  {state.message}
                </p>
              ) : null}

              {canUpdate ? (
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" disabled={pending}>
                    {pending ? "Saving…" : "Save store settings"}
                  </Button>
                  {dirty ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="bg-white"
                      onClick={() => {
                        setName(tenant.name);
                        setCurrency(tenant.currency.trim().toUpperCase());
                        setDirty(false);
                      }}
                    >
                      Discard changes
                    </Button>
                  ) : null}
                </div>
              ) : null}
            </form>
          </CardContent>
        </Card>

        {/* Right column: Status, Domain & SEO Readiness */}
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <p className="eyebrow">Storefront &amp; availability</p>
              <CardTitle className="text-xl">Status &amp; canonical URL</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="flex items-center justify-between rounded-xl border border-border bg-secondary/35 px-4 py-3">
                <div className="flex items-center gap-2">
                  <Store className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span className="font-medium">Store status</span>
                </div>
                <Badge variant={isStoreActive ? "default" : "outline"} className="capitalize">
                  {tenant.status}
                </Badge>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-border bg-secondary/35 px-4 py-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span className="font-medium">Plan tier</span>
                </div>
                <Badge variant="secondary" className="capitalize">
                  {tenant.plan_tier}
                </Badge>
              </div>

              <div className="space-y-1.5 rounded-xl border border-border bg-white p-4">
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  Canonical storefront URL
                </p>
                <p className="break-all font-mono text-xs text-foreground">{canonicalStoreUrl}</p>
                {isStoreActive ? (
                  <Link
                    href={`/store/${tenant.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    Open public storefront
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Storefront is offline while status is {tenant.status}.
                  </p>
                )}
              </div>

              <p className="text-xs leading-5 text-muted-foreground">
                Store status transitions (active ↔ archived) require the{" "}
                <code className="font-mono text-foreground">set_tenant_status()</code> RPC in
                pending migration 0004.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <p className="eyebrow">Domain &amp; SEO readiness</p>
              <CardTitle className="text-xl">Custom domain &amp; search metadata</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="space-y-2 rounded-xl border border-border bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    <Globe className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    Custom domain
                  </span>
                  <Badge variant={tenant.domain_verified ? "default" : "outline"}>
                    {tenant.domain_verified ? "Verified" : "Not configured"}
                  </Badge>
                </div>
                <p className="font-mono text-xs text-foreground">
                  {tenant.custom_domain ?? "No custom domain connected"}
                </p>
                <p className="text-xs leading-5 text-muted-foreground">
                  Custom domain DNS verification and TLS provisioning are deferred until Milestone 5+
                  domain infrastructure is approved.
                </p>
              </div>

              <div className="space-y-1.5 rounded-xl border border-border bg-secondary/30 p-4 text-xs leading-5">
                <p className="font-semibold text-foreground">Active storefront SEO metadata</p>
                <p className="text-muted-foreground">
                  Storefront homepage, collection, and product pages automatically publish server-side
                  canonical URLs and Open Graph / page titles derived from{" "}
                  <strong className="text-foreground">{tenant.name}</strong> and live catalog items.
                </p>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Extended Profile & SEO Overrides Blocked by Migration 0004 */}
      <Card>
        <CardHeader>
          <p className="eyebrow">Schema dependency · Migration 0004</p>
          <CardTitle className="text-xl">
            Business contact, country, address &amp; custom SEO overrides
          </CardTitle>
          <CardDescription className="leading-6">
            {extendedSettingsAvailable
              ? "Extended store settings table detected."
              : "These fields map to public.store_settings and public.supported_countries in migration 0004, which is currently on hold."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-start gap-3 rounded-xl border border-border bg-secondary/40 px-4 py-3.5 text-xs leading-5 text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              Per SHAHCART data-integrity rules, extended fields are locked below rather than stored
              in fake client state until migration{" "}
              <code className="font-mono text-foreground">0004_store_settings_and_branding.sql</code>{" "}
              is reviewed and approved for deployment.
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="ext-email">Support email</Label>
              <Input id="ext-email" disabled placeholder="Requires store_settings (0004)" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ext-phone">Support phone</Label>
              <Input id="ext-phone" disabled placeholder="Requires store_settings (0004)" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ext-country">Country (ISO alpha-2)</Label>
              <Input id="ext-country" disabled placeholder="Requires supported_countries (0004)" />
            </div>
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="ext-desc">Store description &amp; business address</Label>
              <Input
                id="ext-desc"
                disabled
                placeholder="Requires store_settings.description & business_address (0004)"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
              <Label htmlFor="ext-seo">Custom SEO title, meta description &amp; social sharing image</Label>
              <Input
                id="ext-seo"
                disabled
                placeholder="Requires store_settings.seo_config (0004)"
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
