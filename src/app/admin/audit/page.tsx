import { Lock, ScrollText, ShieldCheck } from "lucide-react";
import { enforceAdminPageAccess } from "@/app/admin/_auth";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PlatformAdminService } from "@/services/platform-admin.service";

export const dynamic = "force-dynamic";

const ACTIVE_DATABASE_SAFEGUARDS = [
  {
    name: "trg_protect_profile_admin_flag (0001)",
    detail:
      "Blocks ordinary authenticated users or JWT clients from modifying profiles.is_platform_admin.",
  },
  {
    name: "trg_prevent_last_owner_removal (0002)",
    detail:
      "Locks tenant ownership transitions transactionally so a store can never lose its last owner.",
  },
  {
    name: "Column-level GRANT UPDATE restrictions (0001, 0003)",
    detail:
      "Restricts tenants UPDATE grants to name, custom_domain, currency, and theme_config; status and plan_tier remain locked.",
  },
  {
    name: "Middleware x-tenant-* header sanitization",
    detail:
      "Strips untrusted client-supplied tenant headers before Next.js Route Handlers and Server Components execute.",
  },
] as const;

export default async function AdminAuditPage() {
  const { profile } = await enforceAdminPageAccess("/admin/audit");
  const auditOverview = await PlatformAdminService.getAuditOverview(profile);

  return (
    <div className="space-y-6">
      <header className="border-b border-border pb-6">
        <p className="eyebrow">Compliance & traceability</p>
        <h1 className="mt-2 text-3xl leading-tight sm:text-4xl">Platform Audit Log</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Persistent audit event trail and database-level security protections.
        </p>
      </header>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ScrollText className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle className="text-xl">Audit persistence status</CardTitle>
            </div>
            <Badge variant={auditOverview.capability.supported ? "default" : "outline"}>
              {auditOverview.capability.supported ? "Active" : "Blocked / Schema Required"}
            </Badge>
          </div>
          <CardDescription>
            {auditOverview.capability.supported
              ? auditOverview.capability.reason
              : "Audit logging is not simulated locally when database persistence is absent."}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {!auditOverview.capability.supported ? (
            <div className="flex items-start gap-3 rounded-xl border border-border bg-secondary/25 p-4 text-xs leading-5 text-muted-foreground">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="font-semibold text-foreground">
                  Missing dependency: {auditOverview.capability.blockedBy}
                </p>
                <p className="mt-1">{auditOverview.capability.reason}</p>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <CardTitle className="text-xl">Enforced security controls in migrations 0001–0007</CardTitle>
          </div>
          <CardDescription>
            Database triggers and privilege boundaries active even before an audit table is added.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          {ACTIVE_DATABASE_SAFEGUARDS.map((item) => (
            <div key={item.name} className="rounded-xl border border-border bg-secondary/20 p-4">
              <p className="text-sm font-semibold text-foreground">{item.name}</p>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">{item.detail}</p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
