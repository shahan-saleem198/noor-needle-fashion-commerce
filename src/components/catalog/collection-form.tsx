"use client";

import { useActionState } from "react";
import { createCollectionAction, updateCollectionAction } from "@/app/(dashboard)/dashboard/[slug]/collections/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { CatalogActionState, Collection } from "@/domain/catalog/types";

interface CollectionFormProps {
  tenantSlug: string;
  collection?: Collection;
}

const initialState: CatalogActionState = {};

export function CollectionForm({ tenantSlug, collection }: CollectionFormProps) {
  const action = collection
    ? updateCollectionAction.bind(null, tenantSlug, collection.id)
    : createCollectionAction.bind(null, tenantSlug);
  const [state, formAction, pending] = useActionState(action, initialState);
  const prefix = collection ? `edit-collection-${collection.id}` : "new-collection";

  return (
    <Card>
      <CardHeader><p className="eyebrow">{collection ? "Collection details" : "New collection"}</p><CardTitle className="text-2xl">{collection ? "Edit collection" : "Create a collection"}</CardTitle><CardDescription className="leading-6">Organize this workspace’s products into named edits and seasonal selections.</CardDescription></CardHeader>
      <CardContent><form action={formAction} className="space-y-5">
        <div className="space-y-2"><Label htmlFor={`${prefix}-name`}>Collection name</Label><Input id={`${prefix}-name`} name="name" required maxLength={160} defaultValue={collection?.name ?? ""} placeholder="The linen edit" /></div>
        <div className="space-y-2"><Label htmlFor={`${prefix}-slug`}>Collection slug</Label><Input id={`${prefix}-slug`} name="slug" required maxLength={160} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={collection?.slug ?? ""} placeholder="the-linen-edit" /></div>
        <div className="space-y-2"><Label htmlFor={`${prefix}-status`}>Status</Label><Select id={`${prefix}-status`} name="status" defaultValue={collection?.status ?? "draft"}><option value="draft">Draft</option><option value="active">Active</option><option value="archived">Archived</option></Select></div>
        <div className="space-y-2"><Label htmlFor={`${prefix}-description`}>Description</Label><textarea id={`${prefix}-description`} name="description" maxLength={5000} rows={4} defaultValue={collection?.description ?? ""} className="flex w-full rounded-lg border border-input bg-white px-3.5 py-3 text-sm text-foreground shadow-sm transition placeholder:text-muted-foreground/75 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20" placeholder="A short introduction to this selection." /></div>
        {state.error ? <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{state.error}</p> : null}
        {state.message ? <p role="status" className="rounded-lg border border-border bg-secondary/70 px-3.5 py-3 text-sm text-secondary-foreground">{state.message}</p> : null}
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : collection ? "Save collection" : "Create collection"}</Button>
      </form></CardContent>
    </Card>
  );
}
