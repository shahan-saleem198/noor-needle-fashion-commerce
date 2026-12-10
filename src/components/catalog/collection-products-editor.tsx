"use client";

import { useActionState } from "react";
import { addProductToCollectionAction, removeProductFromCollectionAction } from "@/app/(dashboard)/dashboard/[slug]/collections/actions";
import type { CatalogActionState, Product } from "@/domain/catalog/types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

const initialState: CatalogActionState = {};

interface CollectionProductsEditorProps {
  tenantSlug: string;
  collectionId: string;
  products: Product[];
  selectedProductIds: string[];
  canManage: boolean;
}

export function CollectionProductsEditor({ tenantSlug, collectionId, products, selectedProductIds, canManage }: CollectionProductsEditorProps) {
  const selected = new Set(selectedProductIds);
  const includedProducts = products.filter((product) => selected.has(product.id));
  const availableProducts = products.filter((product) => !selected.has(product.id));
  const [addState, addAction, adding] = useActionState(
    addProductToCollectionAction.bind(null, tenantSlug, collectionId), initialState,
  );
  const [removeState, removeAction, removing] = useActionState(
    removeProductFromCollectionAction.bind(null, tenantSlug, collectionId), initialState,
  );

  return (
    <Card>
      <CardHeader><p className="eyebrow">Collection assortment</p><CardTitle className="text-2xl">Products in this collection</CardTitle><CardDescription className="leading-6">Assignments are restricted to products in this verified workspace.</CardDescription></CardHeader>
      <CardContent className="space-y-5">
        {canManage && availableProducts.length > 0 ? <form action={addAction} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto]"><Select name="product_id" aria-label="Choose a product to add" required defaultValue=""><option value="" disabled>Choose a product</option>{availableProducts.map((product) => <option key={product.id} value={product.id}>{product.name} · {product.sku}</option>)}</Select><Button type="submit" disabled={adding}>{adding ? "Adding…" : "Add product"}</Button></form> : null}
        {(addState.error || removeState.error) ? <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3.5 py-3 text-sm text-destructive">{addState.error ?? removeState.error}</p> : null}
        {(addState.message || removeState.message) ? <p role="status" className="rounded-lg border border-border bg-secondary/70 px-3.5 py-3 text-sm text-secondary-foreground">{addState.message ?? removeState.message}</p> : null}
        {includedProducts.length === 0 ? <div className="rounded-xl border border-dashed border-border px-5 py-9 text-center"><p className="font-medium text-foreground">No products assigned</p><p className="mt-1 text-sm text-muted-foreground">Add products from this workspace to build the collection.</p></div> : <Table><TableHeader><TableRow><TableHead>Product</TableHead><TableHead>SKU</TableHead><TableHead>Status</TableHead>{canManage ? <TableHead className="text-right">Action</TableHead> : null}</TableRow></TableHeader><TableBody>{includedProducts.map((product) => <TableRow key={product.id}><TableCell className="font-medium">{product.name}</TableCell><TableCell>{product.sku}</TableCell><TableCell className="capitalize">{product.status}</TableCell>{canManage ? <TableCell className="text-right"><form action={removeAction}><input type="hidden" name="product_id" value={product.id} /><Button size="sm" variant="outline" type="submit" disabled={removing}>{removing ? "Removing…" : "Remove"}</Button></form></TableCell> : null}</TableRow>)}</TableBody></Table>}
        {products.length === 0 ? <p className="text-sm text-muted-foreground">Create a product before assigning items to a collection.</p> : null}
      </CardContent>
    </Card>
  );
}
