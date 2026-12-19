"use client";

import { useActionState, useState } from "react";
import { updateProductInventoryAction } from "@/app/(dashboard)/dashboard/[slug]/products/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { CatalogActionState } from "@/domain/catalog/types";
import { LOW_STOCK_THRESHOLD } from "@/domain/dashboard/overview";

interface QuickInventoryControlProps {
  tenantSlug: string;
  productId: string;
  currentQuantity: number;
  canManage: boolean;
}

const initialState: CatalogActionState = {};

export function QuickInventoryControl({
  tenantSlug,
  productId,
  currentQuantity,
  canManage,
}: QuickInventoryControlProps) {
  const [quantity, setQuantity] = useState(String(currentQuantity));
  const [state, formAction, pending] = useActionState(
    updateProductInventoryAction.bind(null, tenantSlug, productId),
    initialState,
  );

  const parsedQty = Number(quantity);
  const stockBadge =
    currentQuantity === 0
      ? { label: "Out of stock", variant: "destructive" as const }
      : currentQuantity <= LOW_STOCK_THRESHOLD
        ? { label: "Low stock", variant: "secondary" as const }
        : { label: "In stock", variant: "outline" as const };

  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Inventory</p>
          <CardTitle className="mt-1 text-xl">Stock level</CardTitle>
          <CardDescription className="mt-1">
            Available units used for storefront eligibility and checkout reservation.
          </CardDescription>
        </div>
        <Badge variant={stockBadge.variant}>{stockBadge.label}</Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="font-editorial text-3xl tabular-nums">{currentQuantity} units</p>
        {canManage ? (
          <form action={formAction} className="space-y-3">
            <div className="space-y-1.5">
              <Label htmlFor="quick-inventory-quantity">Update quantity</Label>
              <div className="flex gap-2">
                <Input
                  id="quick-inventory-quantity"
                  name="inventory_quantity"
                  type="number"
                  min={0}
                  max={2147483647}
                  step={1}
                  required
                  value={quantity}
                  onChange={(event) => setQuantity(event.target.value)}
                  className="bg-white"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  disabled={pending || !Number.isInteger(parsedQty) || parsedQty < 0}
                  className="shrink-0"
                >
                  {pending ? "Saving…" : "Update"}
                </Button>
              </div>
            </div>
            {state.error ? (
              <p role="alert" className="text-xs text-destructive">
                {state.error}
              </p>
            ) : null}
            {state.message ? (
              <p role="status" className="text-xs text-emerald-800">
                {state.message}
              </p>
            ) : null}
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
