"use client";

import { useActionState } from "react";
import { deleteCollectionAction, setCollectionStatusAction } from "@/app/(dashboard)/dashboard/[slug]/collections/actions";
import type { CatalogActionState, Collection } from "@/domain/catalog/types";
import { Button } from "@/components/ui/button";

const initialState: CatalogActionState = {};

export function CollectionRowActions({ tenantSlug, collection }: { tenantSlug: string; collection: Collection }) {
  const nextStatus = collection.status === "active" ? "archived" : "active";
  const [status, statusAction, statusPending] = useActionState(
    setCollectionStatusAction.bind(null, tenantSlug, collection.id), initialState,
  );
  const [deletion, deleteAction, deletePending] = useActionState(
    deleteCollectionAction.bind(null, tenantSlug, collection.id), initialState,
  );

  return (
    <div className="flex min-w-32 flex-wrap justify-end gap-2">
      <form action={statusAction}><input type="hidden" name="status" value={nextStatus} /><Button size="sm" variant="outline" type="submit" disabled={statusPending}>{statusPending ? "Saving…" : collection.status === "active" ? "Archive" : collection.status === "archived" ? "Restore" : "Publish"}</Button></form>
      {collection.status === "archived" ? <form action={deleteAction} onSubmit={(event) => { if (!window.confirm("Permanently delete this archived collection and its product assignments?")) event.preventDefault(); }}><Button size="sm" variant="destructive" type="submit" disabled={deletePending}>{deletePending ? "Deleting…" : "Delete"}</Button></form> : null}
      {(status.error || status.message || deletion.error || deletion.message) ? <p className="basis-full text-right text-xs" role={status.error || deletion.error ? "alert" : "status"}>{status.error ?? deletion.error ?? status.message ?? deletion.message}</p> : null}
    </div>
  );
}
