import Link from "next/link";
import { ArrowUpRight, ShieldCheck, Store, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { TenantService } from "@/services/tenant.service";

export const dynamic = "force-dynamic";

interface DashboardOverviewPageProps {
  params: Promise<{ slug: string }>;
}

export default async function DashboardOverviewPage({ params }: DashboardOverviewPageProps) {
  const { slug } = await params;
  const { supabase, tenant, role } = await requireTenantContext(slug);
  const members = await TenantService.listMembers(supabase, tenant.id);

  return (
    <div className="space-y-7 sm:space-y-9">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="eyebrow">Workspace overview</p><h1 className="mt-2 text-4xl leading-tight sm:text-5xl">Welcome to {tenant.name}.</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">Your brand workspace, settings, and team access in one place.</p></div>
        <Link href={`/dashboard/${tenant.slug}/team`} className="shrink-0"><Button variant="outline" className="w-full bg-white sm:w-auto">Manage your team <ArrowUpRight className="ml-2 h-4 w-4" aria-hidden="true" /></Button></Link>
      </div>

      <section aria-label="Workspace details" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Card><CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3"><div><CardDescription>Store status</CardDescription><CardTitle className="mt-3 text-2xl capitalize">{tenant.status}</CardTitle></div><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary"><Store className="h-[18px] w-[18px]" aria-hidden="true" /></span></CardHeader><CardContent className="flex items-center gap-2 border-t border-border/70 pt-4 text-sm"><span className="text-muted-foreground">Plan</span><Badge variant="secondary" className="capitalize">{tenant.plan_tier}</Badge></CardContent></Card>
        <Card><CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3"><div><CardDescription>Your access</CardDescription><CardTitle className="mt-3 text-2xl capitalize">{role}</CardTitle></div><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary"><ShieldCheck className="h-[18px] w-[18px]" aria-hidden="true" /></span></CardHeader><CardContent className="border-t border-border/70 pt-4 text-sm text-muted-foreground">Workspace currency <span className="font-medium text-foreground">{tenant.currency}</span></CardContent></Card>
        <Card className="sm:col-span-2 xl:col-span-1"><CardHeader className="flex flex-row items-start justify-between space-y-0 pb-3"><div><CardDescription>Workspace members</CardDescription><CardTitle className="mt-3 text-2xl">{members.length}</CardTitle></div><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary"><Users className="h-[18px] w-[18px]" aria-hidden="true" /></span></CardHeader><CardContent className="border-t border-border/70 pt-4"><Link href={`/dashboard/${tenant.slug}/team`} className="text-sm font-semibold text-primary underline-offset-4 hover:underline">Review team access</Link></CardContent></Card>
      </section>

      <Card><CardHeader className="pb-3"><p className="eyebrow">Workspace foundation</p><CardTitle className="text-2xl">Your workspace, at a glance.</CardTitle><CardDescription className="max-w-2xl leading-6">Manage your brand workspace and team access from here.</CardDescription></CardHeader><CardContent className="border-t border-border/70 pt-5"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="text-sm font-medium text-foreground">Team &amp; roles</p><p className="mt-1 text-sm text-muted-foreground">Review who has access to this brand workspace.</p></div><Link href={`/dashboard/${tenant.slug}/team`}><Button variant="secondary" className="w-full sm:w-auto">View team</Button></Link></div></CardContent></Card>
    </div>
  );
}
