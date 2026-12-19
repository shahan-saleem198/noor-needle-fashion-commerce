"use client";

import { useActionState, useState } from "react";
import { ArrowDown, ArrowUp, ImageIcon, Info, Plus, Star, Trash2 } from "lucide-react";
import {
  addProductImageAction,
  deleteProductImageAction,
  moveProductImageAction,
  setPrimaryProductImageAction,
} from "@/app/(dashboard)/dashboard/[slug]/products/actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { MAX_PRODUCT_IMAGES } from "@/domain/catalog/schemas";
import type { CatalogActionState, ProductImage } from "@/domain/catalog/types";

interface ProductImagesManagerProps {
  tenantSlug: string;
  productId: string;
  productName: string;
  images: ProductImage[];
  canManage: boolean;
}

const initialState: CatalogActionState = {};

function ImageRow({
  tenantSlug,
  productId,
  productName,
  image,
  index,
  total,
  canManage,
}: {
  tenantSlug: string;
  productId: string;
  productName: string;
  image: ProductImage;
  index: number;
  total: number;
  canManage: boolean;
}) {
  const [imgFailed, setImgFailed] = useState(false);
  const [primaryState, primaryAction, primaryPending] = useActionState(
    setPrimaryProductImageAction.bind(null, tenantSlug, productId, image.id),
    initialState,
  );
  const [upState, upAction, upPending] = useActionState(
    moveProductImageAction.bind(null, tenantSlug, productId, image.id, "up"),
    initialState,
  );
  const [downState, downAction, downPending] = useActionState(
    moveProductImageAction.bind(null, tenantSlug, productId, image.id, "down"),
    initialState,
  );
  const [delState, delAction, delPending] = useActionState(
    deleteProductImageAction.bind(null, tenantSlug, productId, image.id),
    initialState,
  );

  const errorMessage = primaryState.error ?? upState.error ?? downState.error ?? delState.error;
  const isPrimary = index === 0;

  return (
    <li className="flex flex-col gap-3 rounded-xl border border-border bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex min-w-0 items-center gap-3">
        <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg border border-border bg-secondary/40">
          {!imgFailed ? (
            // Merchant-provided public HTTPS image URL validated on save.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={image.image_url}
              alt={image.alt_text || productName}
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center text-muted-foreground">
              <ImageIcon className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            {isPrimary ? <Badge variant="default">Primary</Badge> : <Badge variant="outline">#{index + 1}</Badge>}
            {imgFailed ? <Badge variant="destructive">Preview failed</Badge> : null}
          </div>
          <p className="mt-1 truncate text-xs font-medium text-foreground">
            {image.alt_text || "No alt text"}
          </p>
          <p className="mt-0.5 truncate text-[0.7rem] text-muted-foreground">{image.image_url}</p>
          {errorMessage ? (
            <p role="alert" className="mt-1 text-xs text-destructive">
              {errorMessage}
            </p>
          ) : null}
        </div>
      </div>

      {canManage ? (
        <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
          {!isPrimary ? (
            <form action={primaryAction}>
              <Button size="sm" variant="outline" type="submit" disabled={primaryPending}>
                <Star className="h-3.5 w-3.5" aria-hidden="true" />
                {primaryPending ? "Saving…" : "Make primary"}
              </Button>
            </form>
          ) : null}
          {index > 0 ? (
            <form action={upAction}>
              <Button
                size="icon"
                variant="outline"
                type="submit"
                disabled={upPending}
                aria-label="Move image up"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </form>
          ) : null}
          {index < total - 1 ? (
            <form action={downAction}>
              <Button
                size="icon"
                variant="outline"
                type="submit"
                disabled={downPending}
                aria-label="Move image down"
              >
                <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </form>
          ) : null}
          <form
            action={delAction}
            onSubmit={(event) => {
              if (!window.confirm("Remove this image from the product gallery?")) {
                event.preventDefault();
              }
            }}
          >
            <Button
              size="icon"
              variant="outline"
              type="submit"
              disabled={delPending}
              aria-label="Remove product image"
              className="text-destructive hover:bg-destructive/5"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </form>
        </div>
      ) : null}
    </li>
  );
}

export function ProductImagesManager({
  tenantSlug,
  productId,
  productName,
  images,
  canManage,
}: ProductImagesManagerProps) {
  const [imageUrl, setImageUrl] = useState("");
  const [altText, setAltText] = useState("");
  const [state, formAction, pending] = useActionState(
    async (prev: CatalogActionState, formData: FormData) => {
      const result = await addProductImageAction(tenantSlug, productId, prev, formData);
      if (result.message) {
        setImageUrl("");
        setAltText("");
      }
      return result;
    },
    initialState,
  );

  return (
    <Card>
      <CardHeader>
        <p className="eyebrow">Gallery</p>
        <CardTitle className="mt-1 text-2xl">Product images</CardTitle>
        <CardDescription className="leading-6">
          Add public HTTPS image URLs ({images.length}/{MAX_PRODUCT_IMAGES}). The first image serves
          as the primary storefront card photo.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-5">
        <div className="flex items-start gap-2.5 rounded-xl border border-border bg-secondary/40 px-3.5 py-3 text-xs leading-5 text-muted-foreground">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <span>
            Direct file uploads are disabled until Storage migration 0005 is approved. Only
            validated <code className="font-mono text-foreground">https://</code> URLs supported by
            schema 0006 are accepted here.
          </span>
        </div>

        {images.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
            <ImageIcon className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-foreground">No product images yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Add an HTTPS image URL to display photography on the storefront.
            </p>
          </div>
        ) : (
          <ul className="space-y-2.5">
            {images.map((image, index) => (
              <ImageRow
                key={image.id}
                tenantSlug={tenantSlug}
                productId={productId}
                productName={productName}
                image={image}
                index={index}
                total={images.length}
                canManage={canManage}
              />
            ))}
          </ul>
        )}

        {canManage ? (
          <form action={formAction} className="space-y-3 border-t border-border pt-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="product-image-url">HTTPS image URL</Label>
                <Input
                  id="product-image-url"
                  name="image_url"
                  type="url"
                  required
                  maxLength={2048}
                  value={imageUrl}
                  onChange={(event) => setImageUrl(event.target.value)}
                  placeholder="https://cdn.example.com/atelier/silk-kurta-front.jpg"
                  disabled={images.length >= MAX_PRODUCT_IMAGES}
                />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="product-image-alt">
                  Alt text <span className="font-normal text-muted-foreground">(recommended)</span>
                </Label>
                <Input
                  id="product-image-alt"
                  name="alt_text"
                  maxLength={500}
                  value={altText}
                  onChange={(event) => setAltText(event.target.value)}
                  placeholder="Front view of ivory silk embroidered kurta"
                  disabled={images.length >= MAX_PRODUCT_IMAGES}
                />
              </div>
            </div>

            {state.error ? (
              <p role="alert" className="rounded-lg border border-destructive/20 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                {state.error}
              </p>
            ) : null}
            {state.message ? (
              <p role="status" className="rounded-lg border border-border bg-secondary/60 px-3 py-2 text-xs text-secondary-foreground">
                {state.message}
              </p>
            ) : null}

            <Button
              type="submit"
              variant="secondary"
              disabled={pending || images.length >= MAX_PRODUCT_IMAGES}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              {pending ? "Adding image…" : "Add image"}
            </Button>
          </form>
        ) : null}
      </CardContent>
    </Card>
  );
}
