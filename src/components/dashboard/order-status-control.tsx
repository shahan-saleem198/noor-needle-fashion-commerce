"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateOrderStatusAction } from "@/app/(dashboard)/dashboard/[slug]/orders/actions";
import { Button } from "@/components/ui/button";
import type { OrderStatus } from "@/domain/commerce/types";

const labels: Record<OrderStatus, string> = {
  awaiting_payment: "Awaiting payment",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export function OrderStatusControl({
  tenantSlug,
  orderId,
  nextStatuses,
}: {
  tenantSlug: string;
  orderId: string;
  nextStatuses: OrderStatus[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [selected, setSelected] = useState<OrderStatus | "">(nextStatuses[0] ?? "");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  function submit() {
    if (!selected) return;
    setError("");
    setMessage("");
    startTransition(async () => {
      const result = await updateOrderStatusAction(tenantSlug, orderId, selected);
      if (result.error) setError(result.error);
      else {
        setMessage(result.message ?? "Order status updated.");
        router.refresh();
      }
    });
  }

  if (nextStatuses.length === 0) return <p className="text-sm text-muted-foreground">No further status changes are available.</p>;
  return (
    <div className="space-y-3">
      <label className="block text-xs font-medium">Update order status
        <select className="mt-2 min-h-11 w-full border border-input bg-white px-3 text-sm" value={selected} onChange={(event) => setSelected(event.target.value as OrderStatus)} disabled={pending}>
          {nextStatuses.map((status) => <option key={status} value={status}>{labels[status]}</option>)}
        </select>
      </label>
      <Button type="button" onClick={submit} disabled={pending || !selected} className="rounded-none">{pending ? "Saving…" : "Save status"}</Button>
      {error ? <p className="text-sm text-destructive" role="alert">{error}</p> : null}
      {message ? <p className="text-sm text-emerald-800" role="status">{message}</p> : null}
    </div>
  );
}
