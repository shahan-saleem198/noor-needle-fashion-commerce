"use client";

import { useActionState, useEffect, useState } from "react";
import { createProductAction, updateProductAction } from "@/app/(dashboard)/dashboard/[slug]/products/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { CatalogActionState, Collection, Product } from "@/domain/catalog/types";

interface ProductFormProps {
  tenantSlug: string;
  product?: Product;
  collections?: Pick<Collection, "id" | "name" | "status">[];
  selectedCollectionIds?: string[];
}

const initialState: CatalogActionState = {};

function toSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 160);
}

export function ProductForm({
  tenantSlug,
  product,
  collections,
  selectedCollectionIds = [],
}: ProductFormProps) {
  const action = product
    ? updateProductAction.bind(null, tenantSlug, product.id)
    : createProductAction.bind(null, tenantSlug);

  const [name, setName] = useState(product?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugEdited, setSlugEdited] = useState(Boolean(product));
  const [dirty, setDirty] = useState(false);

  const [state, formAction, pending] = useActionState(
    async (prev: CatalogActionState, formData: FormData) => {
      const result = await action(prev, formData);
      if (result.message) {
        setDirty(false);
        if (!product) {
          setName("");
          setSlug("");
          setSlugEdited(false);
        }
      }
      return result;
    },
    initialState,
  );

  useEffect(() => {
    if (!dirty) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty]);

  const prefix = product ? `edit-product-${product.id}` : "new-product";

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="eyebrow">{product ? "Product details" : "New product"}</p>
          {dirty ? (
            <span className="text-xs font-medium text-primary">Unsaved changes</span>
          ) : null}
        </div>
        <CardTitle className="text-2xl">{product ? "Edit product" : "Add a product"}</CardTitle>
        <CardDescription className="leading-6">
          Prices are entered in the workspace currency. New products start as drafts unless you
          choose otherwise.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          action={formAction}
          onChange={() => setDirty(true)}
          className="space-y-5"
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor={`${prefix}-name`}>Product name</Label>
              <Input
                id={`${prefix}-name`}
                name="name"
                required
                maxLength={160}
                value={name}
                onChange={(event) => {
                  const nextName = event.target.value;
                  setName(nextName);
                  if (!slugEdited) {
                    setSlug(toSlug(nextName));
                  }
                }}
                placeholder="Structured linen shirt"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${prefix}-slug`}>Product slug</Label>
              <Input
                id={`${prefix}-slug`}
                name="slug"
                required
                maxLength={160}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                value={slug}
                onChange={(event) => {
                  setSlugEdited(true);
                  setSlug(event.target.value);
                }}
                placeholder="structured-linen-shirt"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${prefix}-sku`}>SKU</Label>
              <Input
                id={`${prefix}-sku`}
                name="sku"
                required
                maxLength={100}
                defaultValue={product?.sku ?? ""}
                placeholder="LIN-SH-001"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${prefix}-inventory`}>Inventory quantity</Label>
              <Input
                id={`${prefix}-inventory`}
                name="inventory_quantity"
                type="number"
                required
                min={0}
                max={2147483647}
                step={1}
                defaultValue={product?.inventory_quantity ?? 0}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${prefix}-price`}>Price</Label>
              <Input
                id={`${prefix}-price`}
                name="price"
                type="number"
                required
                min={0}
                step="0.01"
                defaultValue={product?.price ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${prefix}-compare`}>
                Compare-at price <span className="font-normal text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id={`${prefix}-compare`}
                name="compare_at_price"
                type="number"
                min={0}
                step="0.01"
                defaultValue={product?.compare_at_price ?? ""}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor={`${prefix}-status`}>Status</Label>
              <Select id={`${prefix}-status`} name="status" defaultValue={product?.status ?? "draft"}>
                <option value="draft">Draft</option>
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor={`${prefix}-description`}>Description</Label>
            <textarea
              id={`${prefix}-description`}
              name="description"
              maxLength={10000}
              rows={5}
              defaultValue={product?.description ?? ""}
              className="flex w-full rounded-lg border border-input bg-white px-3.5 py-3 text-sm text-foreground shadow-sm transition placeholder:text-muted-foreground/75 focus-visible:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/20"
              placeholder="Describe the material, silhouette, and details."
            />
          </div>

          {collections ? (
            <fieldset className="space-y-2.5 rounded-xl border border-border bg-secondary/25 p-4">
              <input type="hidden" name="collections_field_present" value="1" />
              <legend className="px-1 text-xs font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                Collections
              </legend>
              {collections.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No collections created yet. You can assign collections after creating one.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {collections.map((collection) => (
                    <label
                      key={collection.id}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-white px-3 py-2 text-sm hover:border-primary/40"
                    >
                      <input
                        type="checkbox"
                        name="collection_ids"
                        value={collection.id}
                        defaultChecked={selectedCollectionIds.includes(collection.id)}
                        className="h-4 w-4 accent-primary"
                      />
                      <span className="min-w-0 truncate font-medium text-foreground">
                        {collection.name}
                      </span>
                      <span className="ml-auto shrink-0 text-[0.68rem] uppercase text-muted-foreground">
                        {collection.status}
                      </span>
                    </label>
                  ))}
                </div>
              )}
            </fieldset>
          ) : null}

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

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : product ? "Save product" : "Create product"}
            </Button>
            {dirty ? (
              <span className="text-xs text-muted-foreground">
                Save changes before leaving this page.
              </span>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
