import { Users } from "lucide-react";
import { TeamManager } from "@/components/dashboard/team-manager";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { TenantService } from "@/services/tenant.service";

export const dynamic = "force-dynamic";

interface TeamPageProps {
  params: Promise<{ slug: string }>;
}

export default async function TeamPage({ params }: TeamPageProps) {
  const { slug } = await params;
  const { supabase, user, tenant, role } = await requireTenantContext(slug);
  const members = await TenantService.listMembers(supabase, tenant.id);

  return (
    <div className="space-y-7 sm:space-y-9">
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="eyebrow">Workspace access</p><h1 className="mt-2 text-4xl leading-tight sm:text-5xl">Team &amp; roles</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">Manage who can work in {tenant.name} and which actions each role can take.</p></div>
        <div className="flex items-center gap-2 self-start rounded-full border border-border bg-white px-3 py-2 text-xs text-muted-foreground sm:self-auto"><Users className="h-4 w-4 text-primary" aria-hidden="true" />{members.length} {members.length === 1 ? "member" : "members"}</div>
      </div>
      <TeamManager tenantSlug={tenant.slug} actorRole={role} currentUserId={user.id} members={members} />
    </div>
  );
}
