"use client";

import { useActionState, useState } from "react";
import {
  updateCustomerProfileAction,
  type ProfileActionState,
} from "@/app/account/profile/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CustomerProfileFieldName } from "@/domain/tenant/customer-profile-validation";
import type { Profile } from "@/domain/tenant/types";

const initialState: ProfileActionState = {};

export function CustomerProfileForm({ profile }: { profile: Profile }) {
  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [avatarUrl, setAvatarUrl] = useState(profile.avatar_url ?? "");
  const [state, formAction, pending] = useActionState(updateCustomerProfileAction, initialState);
  const [editedFields, setEditedFields] = useState<Partial<Record<CustomerProfileFieldName, boolean>>>({});
  const fullNameError = editedFields.fullName ? undefined : state.fieldErrors?.fullName;
  const avatarUrlError = editedFields.avatarUrl ? undefined : state.fieldErrors?.avatarUrl;

  return (
    <Card>
      <CardHeader>
        <p className="eyebrow">Personal details</p>
        <CardTitle className="text-2xl">Profile settings</CardTitle>
        <CardDescription className="leading-6">
          Updates are saved directly to your personal account record. Account role escalation is
          locked by database triggers.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} onSubmit={() => setEditedFields({})} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="profile-email">Email address</Label>
            <Input id="profile-email" value={profile.email} readOnly disabled className="bg-secondary/40" />
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-full-name">Full name</Label>
            <Input
              id="profile-full-name"
              name="fullName"
              required
              minLength={1}
              maxLength={100}
              value={fullName}
              onChange={(event) => {
                setFullName(event.target.value);
                setEditedFields((current) => ({ ...current, fullName: true }));
              }}
              disabled={pending}
              aria-invalid={Boolean(fullNameError)}
              aria-describedby={fullNameError ? "profile-full-name-error" : undefined}
            />
            {fullNameError ? <p id="profile-full-name-error" role="alert" className="text-xs text-destructive">{fullNameError}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-avatar-url">
              Avatar URL <span className="font-normal text-muted-foreground">(optional https://)</span>
            </Label>
            <Input
              id="profile-avatar-url"
              name="avatarUrl"
              type="url"
              value={avatarUrl}
              onChange={(event) => {
                setAvatarUrl(event.target.value);
                setEditedFields((current) => ({ ...current, avatarUrl: true }));
              }}
              placeholder="https://cdn.example.com/avatar.jpg"
              disabled={pending}
              aria-invalid={Boolean(avatarUrlError)}
              aria-describedby={avatarUrlError ? "profile-avatar-url-error" : undefined}
            />
            {avatarUrlError ? <p id="profile-avatar-url-error" role="alert" className="text-xs text-destructive">{avatarUrlError}</p> : null}
          </div>

          {state.error ? (
            <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">
              {state.error}
            </p>
          ) : null}
          {state.message ? (
            <p role="status" className="rounded-lg border border-border bg-secondary/70 px-3.5 py-3 text-sm text-secondary-foreground">
              {state.message}
            </p>
          ) : null}

          <Button type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save profile"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
