"use client";

import { useActionState } from "react";
import { createProductAction, updateProductAction } from "@/app/(dashboard)/dashboard/[slug]/products/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { CatalogActionState, Product } from "@/domain/catalog/types";

interface ProductFormProps {
  tenantSlug: string;
  product?: Product;
}

const initialState: CatalogActionState = {};

export function ProductForm({ tenantSlug, product }: ProductFormProps) {
  const action = product
    ? updateProductAction.bind(null, tenantSlug, product.id)
    : createProductAction.bind(null, tenantSlug);
  const [state, formAction, pending] = useActionState(action, initialState);
  const prefix = product ? `edit-product-${product.id}` : "new-product";

  return (
    <Card>
      <CardHeader>
        <p className="eyebrow">{product ? "Product details" : "New product"}</p>
        <CardTitle className="text-2xl">{product ? "Edit product" : "Add a product"}</CardTitle>
        <CardDescription className="leading-6">Prices are entered in the workspace currency. New products start as drafts unless you choose otherwise.</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2"><Label htmlFor={`${prefix}-name`}>Product name</Label><Input id={`${prefix}-name`} name="name" required maxLength={160} defaultValue={product?.name ?? ""} placeholder="Structured linen shirt" /></div>
            <div className="space-y-2"><Label htmlFor={`${prefix}-slug`}>Product slug</Label><Input id={`${prefix}-slug`} name="slug" required maxLength={160} pattern="[a-z0-9]+(-[a-z0-9]+)*" defaultValue={product?.slug ?? ""} placeholder="structured-linen-shirt" /></div>
            <div className="space-y-2"><Label htmlFor={`${prefix}-sku`}>SKU</Label><Input id={`${prefix}-sku`} name="sku" required maxLength={100} defaultValue={product?.sku ?? ""} placeholder="LIN-SH-001" /></div>
            <div className="space-y-2"><Label htmlFor={`${prefix}-inventory`}>Inventory quantity</Label><Input id={`${prefix}-inventory`} name="inventory_quantity" type="number" required min={0} step={1} defaultValue={product?.inventory_quantity ?? 0} /></div>
            <div className="space-y-2"><Label htmlFor={`${prefix}-price`}>Price</Label><Input id={`${prefix}-price`} name="price" type="number" required min={0} step="0.01" defaultValue={product?.price ?? ""} /></div>
            <div className="space-y-2"><Label htmlFor={`${prefix}-compare`}>Compare-at price <span className="font-normal text-muted-foreground">(optional)</span></Label><Input id={`${prefix}-compare`} name="compare_at_price" type="number" min={0} step="0.01" defaultValue={product?.compare_at_price ?? ""} /></div>
            <div className="space-y-2"><Label htmlFor={`${prefix}-status`}>Status</Label><Select id={`${prefix}-status`} name="status" defaultValue={product?.status ?? "draft"}><option value="draft">Draft</option><option value="active">Active</option><option value="archived">Archived</option></Select></div>
          </div>
          <div className="space-y-2"><Label htmlFor={`${prefix}-description`}>Description</Label><textarea id={`${prefix}-description`} name="description" maxLength={10000} rows={5} defaultValue={product?.description ?? ""} className="flex w-full rounded-lg border border-input bg-white px-3.5 py-3 text-sm text-foreground shadow-sm transition placeholder:text-muted-foreground/75 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20" placeholder="Describe the material, silhouette, and details." /></div>
          {state.error ? <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{state.error}</p> : null}
          {state.message ? <p role="status" className="rounded-lg border border-border bg-secondary/70 px-3.5 py-3 text-sm text-secondary-foreground">{state.message}</p> : null}
          <Button type="submit" disabled={pending}>{pending ? "Saving…" : product ? "Save product" : "Create product"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
