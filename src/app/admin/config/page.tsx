import { CheckCircle2, Globe, Lock, Server, ShieldCheck } from "lucide-react";
import { enforceAdminPageAccess } from "@/app/admin/_auth";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PlatformAdminService } from "@/services/platform-admin.service";

export const dynamic = "force-dynamic";

function capabilityBadgeVariant(
  status: "available" | "read_only" | "blocked",
): "default" | "secondary" | "outline" {
  if (status === "available") return "default";
  if (status === "read_only") return "secondary";
  return "outline";
}

export default async function AdminConfigPage() {
  const { profile } = await enforceAdminPageAccess("/admin/config");
  const config = PlatformAdminService.getConfigOverview(profile);

  return (
    <div className="space-y-6">
      <header className="border-b border-border pb-6">
        <p className="eyebrow">Runtime & readiness</p>
        <h1 className="mt-2 text-3xl leading-tight sm:text-4xl">Platform Configuration</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Non-secret runtime posture, provider integration status, and database migration capability
          boundaries. Secret keys and tokens are never rendered.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle className="text-xl">Environment & host verification</CardTitle>
            </div>
            <CardDescription>
              Presence and public hostnames only — private credentials stay masked.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5 text-sm">
            {[
              {
                label: "Application URL host",
                value: config.environment.appHost ?? "Not configured",
                ok: config.environment.appUrlConfigured,
              },
              {
                label: "Multi-tenant root domain",
                value: config.environment.rootDomain ?? "Not configured",
                ok: Boolean(config.environment.rootDomain),
              },
              {
                label: "Supabase project host",
                value: config.environment.supabaseHost ?? "Not configured",
                ok: config.environment.supabaseUrlConfigured,
              },
              {
                label: "Supabase publishable / anon key",
                value: config.environment.anonKeyConfigured ? "Configured (masked)" : "Missing",
                ok: config.environment.anonKeyConfigured,
              },
              {
                label: "Supabase service role key",
                value: config.environment.serviceRoleKeyConfigured ? "Configured (masked)" : "Missing",
                ok: config.environment.serviceRoleKeyConfigured,
              },
              {
                label: "Session signing secret",
                value: config.environment.sessionSecretConfigured ? "Configured (masked)" : "Missing",
                ok: config.environment.sessionSecretConfigured,
              },
            ].map((row) => (
              <div
                key={row.label}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border px-3.5 py-2.5"
              >
                <span className="text-xs text-muted-foreground">{row.label}</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs text-foreground">{row.value}</span>
                  <Badge variant={row.ok ? "default" : "secondary"}>
                    {row.ok ? "Ready" : "Unset"}
                  </Badge>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                <CardTitle className="text-xl">External adapters</CardTitle>
              </div>
              <CardDescription>Replaceable payment, email, and audit providers.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {[
                { name: "Payment gateway", status: config.integrations.paymentProvider },
                { name: "Transactional email", status: config.integrations.emailProvider },
                { name: "Platform audit storage", status: config.integrations.auditStorage },
              ].map((item) => (
                <div
                  key={item.name}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border p-3.5"
                >
                  <div>
                    <p className="text-xs font-semibold text-foreground">{item.name}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">{item.status.label}</p>
                  </div>
                  <Badge variant={item.status.configured ? "default" : "outline"}>
                    {item.status.configured ? "Connected" : "Not configured"}
                  </Badge>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Globe className="h-4 w-4 text-primary" aria-hidden="true" />
                <CardTitle className="text-xl">Commerce localization defaults</CardTitle>
              </div>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-muted-foreground">
              <div>
                <p className="font-semibold text-foreground">
                  Supported currencies ({config.commerceCapabilities.supportedCurrencies.length})
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {config.commerceCapabilities.supportedCurrencies.map((currency) => (
                    <Badge key={currency} variant="secondary">
                      {currency}
                    </Badge>
                  ))}
                </div>
              </div>
              <p>
                Supported checkout shipping countries:{" "}
                <span className="font-semibold text-foreground">
                  {config.commerceCapabilities.supportedCheckoutCountriesCount}
                </span>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-primary" aria-hidden="true" />
            <CardTitle className="text-xl">Migration & capability matrix (0001–0007)</CardTitle>
          </div>
          <CardDescription>
            Authoritative status of platform capabilities against currently deployed database rules.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-2">
          {config.schemaCapabilities.map((item) => (
            <div key={item.key} className="rounded-xl border border-border bg-secondary/15 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">
                  {item.status === "available" ? (
                    <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
                  ) : null}
                  {item.label}
                </p>
                <Badge variant={capabilityBadgeVariant(item.status)} className="capitalize">
                  {item.status.replace("_", " ")}
                </Badge>
              </div>
              <p className="mt-2 text-xs leading-5 text-muted-foreground">{item.detail}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
