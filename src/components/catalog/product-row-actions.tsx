"use client";

import { useActionState } from "react";
import { deleteProductAction, setProductStatusAction } from "@/app/(dashboard)/dashboard/[slug]/products/actions";
import type { CatalogActionState, Product } from "@/domain/catalog/types";
import { Button } from "@/components/ui/button";

const initialState: CatalogActionState = {};

export function ProductRowActions({ tenantSlug, product }: { tenantSlug: string; product: Product }) {
  const nextStatus = product.status === "active" ? "archived" : "active";
  const [status, statusAction, statusPending] = useActionState(
    setProductStatusAction.bind(null, tenantSlug, product.id),
    initialState,
  );
  const [deletion, deleteAction, deletePending] = useActionState(
    deleteProductAction.bind(null, tenantSlug, product.id),
    initialState,
  );

  return (
    <div className="flex min-w-32 flex-wrap justify-end gap-2">
      <form
        action={statusAction}
        onSubmit={(event) => {
          if (nextStatus === "archived") {
            if (!window.confirm(`Archive "${product.name}"? It will be hidden from the public storefront.`)) {
              event.preventDefault();
            }
          }
        }}
      >
        <input type="hidden" name="status" value={nextStatus} />
        <Button size="sm" variant="outline" type="submit" disabled={statusPending}>
          {statusPending
            ? "Saving…"
            : product.status === "active"
              ? "Archive"
              : product.status === "archived"
                ? "Restore"
                : "Publish"}
        </Button>
      </form>
      {product.status === "archived" ? (
        <form
          action={deleteAction}
          onSubmit={(event) => {
            if (!window.confirm(`Permanently delete archived product "${product.name}"? This cannot be undone.`)) {
              event.preventDefault();
            }
          }}
        >
          <Button size="sm" variant="destructive" type="submit" disabled={deletePending}>
            {deletePending ? "Deleting…" : "Delete"}
          </Button>
        </form>
      ) : null}
      {status.error || status.message || deletion.error || deletion.message ? (
        <p
          className="basis-full text-right text-xs"
          role={status.error || deletion.error ? "alert" : "status"}
        >
          {status.error ?? deletion.error ?? status.message ?? deletion.message}
        </p>
      ) : null}
    </div>
  );
}
