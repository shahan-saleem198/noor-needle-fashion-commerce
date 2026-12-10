"use client";

import { useActionState, useState } from "react";
import { createTenantAction, type CreateTenantState } from "@/app/onboarding/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";

const initialState: CreateTenantState = {};

function slugify(value: string): string {
  return value.toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 48);
}

export function CreateTenantForm() {
  const [state, formAction, isPending] = useActionState(createTenantAction, initialState);
  const [slug, setSlug] = useState("");
  const [slugEdited, setSlugEdited] = useState(false);

  return (
    <Card className="lg:sticky lg:top-28">
      <CardHeader><p className="eyebrow">New workspace</p><CardTitle className="text-2xl">Create a brand workspace</CardTitle><CardDescription className="leading-6">You will be assigned as the founding owner of this isolated store tenant.</CardDescription></CardHeader>
      <CardContent><form action={formAction} className="space-y-5">
        <div className="space-y-2"><Label htmlFor="name">Brand or store name</Label><Input id="name" name="name" required minLength={2} maxLength={100} placeholder="Maison Solis" onChange={(e) => { if (!slugEdited) setSlug(slugify(e.target.value)); }} /></div>
        <div className="space-y-2"><Label htmlFor="slug">Workspace address</Label><Input id="slug" name="slug" required minLength={3} maxLength={48} pattern="^[a-z0-9][a-z0-9-]{1,46}[a-z0-9]$" placeholder="maison-solis" value={slug} onChange={(e) => { setSlugEdited(true); setSlug(e.target.value.toLowerCase()); }} aria-describedby="slug-help" /><p id="slug-help" className="text-xs leading-5 text-muted-foreground">Use lowercase letters, numbers, and hyphens.</p></div>
        <div className="space-y-2"><Label htmlFor="currency">Store currency</Label><Select id="currency" name="currency" defaultValue="USD"><option value="USD">USD — US Dollar</option><option value="EUR">EUR — Euro</option><option value="GBP">GBP — British Pound</option><option value="CAD">CAD — Canadian Dollar</option></Select></div>
        {state.error ? <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{state.error}</p> : null}
        <Button type="submit" className="w-full" size="lg" disabled={isPending}>{isPending ? "Creating workspace…" : "Create workspace"}</Button>
      </form></CardContent>
    </Card>
  );
}
