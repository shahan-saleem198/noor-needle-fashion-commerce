import Link from "next/link";
import { ArrowLeft, CreditCard, Lock, Mail, Palette } from "lucide-react";
import { StoreSettingsForm } from "@/components/dashboard/store-settings-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  describePaymentStatus,
  TENANT_PAYMENT_CONFIG_CAPABILITY,
} from "@/domain/commerce/payment-provider";
import { hasPermission } from "@/domain/tenant/rbac";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { getPublicEnv } from "@/lib/env";
import {
  AUTH_EMAIL_DELEGATION_NOTE,
  getEmailNotificationStatus,
} from "@/services/notifications/email-provider";
import { PERSISTENT_WEBHOOK_DEDUP_CAPABILITY } from "@/services/payments/webhook-idempotency";
import { TenantService } from "@/services/tenant.service";

export const dynamic = "force-dynamic";

interface StoreSettingsPageProps {
  params: Promise<{ slug: string }>;
}

export default async function StoreSettingsPage({ params }: StoreSettingsPageProps) {
  const { slug } = await params;
  const { supabase, tenant, role } = await requireTenantContext(slug);
  const canUpdate = hasPermission(role, "tenant:update");
  const probe = await TenantService.probeExtendedSettingsAvailability(supabase, tenant.id);
  const { NEXT_PUBLIC_APP_URL } = getPublicEnv();
  const canonicalStoreUrl = `${NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/store/${tenant.slug}`;

  return (
    <div className="space-y-7 sm:space-y-9">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href={`/dashboard/${tenant.slug}`}
            className="mb-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Vendor overview
          </Link>
          <p className="eyebrow">Workspace configuration</p>
          <h1 className="mt-2 text-4xl leading-tight sm:text-5xl">Store settings</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Manage store display identity, billing currency, domain status, and SEO readiness for{" "}
            <strong className="font-medium text-foreground">{tenant.name}</strong>.
          </p>
        </div>

        <Link href={`/dashboard/${tenant.slug}/branding`} className="shrink-0">
          <Button variant="outline" className="bg-white">
            <Palette className="h-4 w-4" aria-hidden="true" />
            Customize branding
          </Button>
        </Link>
      </header>

      <StoreSettingsForm
        tenant={tenant}
        role={role}
        canUpdate={canUpdate}
        canonicalStoreUrl={canonicalStoreUrl}
        extendedSettingsAvailable={probe.available}
      />

      <Card>
        <CardHeader>
          <p className="eyebrow">Payments &amp; transactional notifications</p>
          <CardTitle className="text-xl">Gateway &amp; email readiness</CardTitle>
          <CardDescription>
            Live status of payment providers, per-tenant payment settings, and email delivery
            adapters.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          {(() => {
            const paymentInfo = describePaymentStatus("not_configured");
            const emailInfo = getEmailNotificationStatus();
            return (
              <>
                <div className="rounded-xl border border-border bg-secondary/20 p-4 text-xs leading-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <CreditCard className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      Payment gateway
                    </span>
                    <Badge variant={paymentInfo.configured ? "default" : "outline"}>
                      {paymentInfo.configured ? "Connected" : "Not configured"}
                    </Badge>
                  </div>
                  <p className="mt-2 text-muted-foreground">{paymentInfo.description}</p>
                </div>

                <div className="rounded-xl border border-border bg-secondary/20 p-4 text-xs leading-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <Lock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      Per-store payment keys
                    </span>
                    <Badge variant="outline">Blocked</Badge>
                  </div>
                  <p className="mt-2 text-muted-foreground">
                    {TENANT_PAYMENT_CONFIG_CAPABILITY.reason} Webhook ledger status:{" "}
                    {PERSISTENT_WEBHOOK_DEDUP_CAPABILITY.blockedBy}.
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-secondary/20 p-4 text-xs leading-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                      <Mail className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                      Transactional emails
                    </span>
                    <Badge variant={emailInfo.configured ? "default" : "outline"}>
                      {emailInfo.configured ? "Connected" : "Not configured"}
                    </Badge>
                  </div>
                  <p className="mt-2 text-muted-foreground">
                    {emailInfo.description} {AUTH_EMAIL_DELEGATION_NOTE}
                  </p>
                </div>
              </>
            );
          })()}
        </CardContent>
      </Card>
    </div>
  );
}
