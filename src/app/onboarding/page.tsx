import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ShieldCheck, Store } from "lucide-react";
import { signOutAction } from "@/app/(auth)/actions";
import { CreateTenantForm } from "@/components/onboarding/create-tenant-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AppError } from "@/domain/common/errors";
import { requireAuthenticatedUser } from "@/lib/auth/tenant-context";
import { ProfileService } from "@/services/profile.service";
import { TenantService } from "@/services/tenant.service";

export const dynamic = "force-dynamic";

export default async function OnboardingPage() {
  let context;
  try {
    context = await requireAuthenticatedUser();
  } catch (err) {
    if (err instanceof AppError && err.code === "UNAUTHORIZED") redirect("/login?redirectTo=/onboarding");
    throw err;
  }
  const [profile, workspaces] = await Promise.all([
    ProfileService.getMyProfile(context.supabase, context.user.id).catch(() => null),
    TenantService.listUserTenants(context.supabase),
  ]);

  return (
    <main className="min-h-screen bg-background px-4 py-7 sm:px-7 sm:py-10 lg:px-10">
      <div className="mx-auto max-w-7xl space-y-8 sm:space-y-10">
        <header className="flex flex-col gap-5 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div><Link href="/" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"><Store className="h-4 w-4" aria-hidden="true" />SHAHCART</Link><p className="eyebrow">Your account</p><h1 className="mt-2 text-4xl leading-tight sm:text-5xl">Your workspaces.</h1><p className="mt-3 text-sm text-muted-foreground">Signed in as {profile?.full_name ?? context.user.email} · {context.user.email}</p></div>
          <div className="flex flex-wrap items-center gap-2">
            {profile?.is_platform_admin ? (
              <Link href="/admin">
                <Button type="button" variant="default">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                  Platform admin
                </Button>
              </Link>
            ) : null}
            <form action={signOutAction}><Button type="submit" variant="outline" className="bg-white">Sign out</Button></form>
          </div>
        </header>
        <div className="grid items-start gap-6 lg:grid-cols-[1.15fr_0.85fr] lg:gap-8">
          <section className="space-y-4" aria-labelledby="workspace-list-heading">
            <div className="flex items-end justify-between gap-4"><div><p className="eyebrow">Workspace selection</p><h2 id="workspace-list-heading" className="mt-2 text-2xl sm:text-3xl">Your brand workspaces</h2></div><Badge variant="outline" className="shrink-0 bg-white">{workspaces.length} {workspaces.length === 1 ? "workspace" : "workspaces"}</Badge></div>
            {workspaces.length === 0 ? <Card><CardHeader><span className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary"><Store className="h-5 w-5" aria-hidden="true" /></span><CardTitle className="text-xl">No workspaces yet</CardTitle><CardDescription className="leading-6">Create your first brand workspace to begin.</CardDescription></CardHeader></Card> : <div className="grid gap-3 sm:grid-cols-2">{workspaces.map(({ tenant, role }) => <Card key={tenant.id} className="transition-shadow hover:shadow-md"><CardContent className="flex h-full flex-col justify-between gap-5 p-5"><div><div className="flex items-start justify-between gap-3"><span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary"><Store className="h-[18px] w-[18px]" aria-hidden="true" /></span><Badge variant="secondary" className="capitalize">{role}</Badge></div><h3 className="mt-4 font-editorial text-2xl leading-tight">{tenant.name}</h3><p className="mt-2 break-words text-xs text-muted-foreground">/{tenant.slug} · {tenant.currency} · {tenant.status}</p></div><Link href={`/dashboard/${tenant.slug}`}><Button size="sm" variant="outline" className="w-full justify-between bg-white">Open workspace <ArrowRight className="h-4 w-4" aria-hidden="true" /></Button></Link></CardContent></Card>)}</div>}
          </section>
          <CreateTenantForm />
        </div>
      </div>
    </main>
  );
}
