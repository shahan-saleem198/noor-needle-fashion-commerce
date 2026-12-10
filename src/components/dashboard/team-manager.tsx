"use client";

import { useActionState } from "react";
import { addMemberAction, removeMemberAction, updateMemberRoleAction, type TeamActionState } from "@/app/(dashboard)/dashboard/[slug]/team/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { canModifyMembership, hasPermission } from "@/domain/tenant/rbac";
import { TENANT_ROLES, type TenantMembershipWithProfile, type TenantRole } from "@/domain/tenant/types";

interface TeamManagerProps {
  tenantSlug: string;
  actorRole: TenantRole;
  currentUserId: string;
  members: TenantMembershipWithProfile[];
}

const initialState: TeamActionState = {};

export function TeamManager({ tenantSlug, actorRole, currentUserId, members }: TeamManagerProps) {
  const canManageTeam = hasPermission(actorRole, "team:manage");
  const canManageOwners = hasPermission(actorRole, "team:manage_owner");
  const boundAddAction = addMemberAction.bind(null, tenantSlug);
  const boundUpdateAction = updateMemberRoleAction.bind(null, tenantSlug);
  const boundRemoveAction = removeMemberAction.bind(null, tenantSlug);
  const [addState, addFormAction, isAdding] = useActionState(boundAddAction, initialState);
  const [updateState, updateFormAction, isUpdating] = useActionState(boundUpdateAction, initialState);
  const [removeState, removeFormAction, isRemoving] = useActionState(boundRemoveAction, initialState);
  const assignableRoles = TENANT_ROLES.filter((role) => canManageOwners || role !== "owner");
  const feedback = addState.error ?? updateState.error ?? removeState.error;
  const successMsg = addState.message ?? updateState.message ?? removeState.message;

  return (
    <div className="space-y-6 sm:space-y-8">
      {canManageTeam ? <Card><CardHeader><p className="eyebrow">Invite access</p><CardTitle className="text-2xl">Add a team member</CardTitle><CardDescription className="max-w-2xl leading-6">Grant an existing registered user access to this workspace. {!canManageOwners ? "Admins can assign admin, merchandiser, or support roles." : ""}</CardDescription></CardHeader><CardContent><form action={addFormAction} className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(170px,0.55fr)_auto] sm:items-end"><div className="space-y-2"><Label htmlFor="member-email">User email</Label><Input id="member-email" name="email" type="email" required placeholder="merchandiser@brand.com" autoComplete="email" /></div><div className="space-y-2"><Label htmlFor="member-role">Workspace role</Label><Select id="member-role" name="role" defaultValue="merchandiser">{assignableRoles.map((role) => <option key={role} value={role}>{role}</option>)}</Select></div><Button type="submit" disabled={isAdding} className="w-full sm:w-auto">{isAdding ? "Adding…" : "Add member"}</Button></form></CardContent></Card> : null}
      {feedback ? <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">{feedback}</p> : null}
      {successMsg ? <p role="status" className="rounded-lg border border-border bg-secondary/70 px-4 py-3 text-sm text-secondary-foreground">{successMsg}</p> : null}
      <Card><CardHeader><p className="eyebrow">People</p><CardTitle className="text-2xl">Workspace members</CardTitle><CardDescription className="leading-6">Roles determine which team actions are available. Protected memberships remain unchanged unless your role allows the action.</CardDescription></CardHeader><CardContent className="pt-0"><Table><TableHeader><TableRow><TableHead>Member</TableHead><TableHead>Role</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader><TableBody>
        {members.length === 0 ? <TableRow><TableCell colSpan={3} className="py-10 text-center"><p className="font-medium text-foreground">No team members to show</p><p className="mt-1 text-sm text-muted-foreground">Members will appear here when they belong to this workspace.</p></TableCell></TableRow> : members.map((member) => {
          const isSelf = member.user_id === currentUserId;
          const canModifyTarget = canManageTeam && canModifyMembership(actorRole, member.role);
          return <TableRow key={member.id}><TableCell className="min-w-[190px]"><div className="flex flex-wrap items-center gap-2 font-medium text-foreground">{member.profile.full_name ?? member.profile.email}{isSelf ? <Badge variant="outline">You</Badge> : null}</div><div className="mt-1 text-xs text-muted-foreground">{member.profile.email}</div></TableCell><TableCell className="min-w-[190px]">{canModifyTarget ? <form action={updateFormAction} className="flex items-center gap-2"><input type="hidden" name="membershipId" value={member.id} /><Select name="role" defaultValue={member.role} aria-label={`Role for ${member.profile.email}`} className="h-9 w-36">{assignableRoles.map((role) => <option key={role} value={role}>{role}</option>)}</Select><Button type="submit" size="sm" variant="outline" disabled={isUpdating}>Save</Button></form> : <Badge variant="secondary" className="capitalize">{member.role}</Badge>}</TableCell><TableCell className="min-w-[110px] text-right">{canModifyTarget ? <form action={removeFormAction} className="inline"><input type="hidden" name="membershipId" value={member.id} /><Button type="submit" size="sm" variant="destructive" disabled={isRemoving}>{isRemoving ? "Removing…" : "Remove"}</Button></form> : <span className="text-xs text-muted-foreground">Protected</span>}</TableCell></TableRow>;
        })}
      </TableBody></Table></CardContent></Card>
    </div>
  );
}
