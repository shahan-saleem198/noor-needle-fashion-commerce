import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { ProductForm } from "@/components/catalog/product-form";
import { ProductImagesManager } from "@/components/catalog/product-images-manager";
import { QuickInventoryControl } from "@/components/catalog/quick-inventory-control";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { AppError } from "@/domain/common/errors";
import { hasAnyRole } from "@/domain/tenant/rbac";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { CatalogService } from "@/services/catalog.service";

export const dynamic = "force-dynamic";

interface ProductDetailPageProps {
  params: Promise<{ slug: string; productId: string }>;
}

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
  const { slug, productId } = await params;
  const { supabase, tenant, role } = await requireTenantContext(slug);

  let product;
  try {
    product = await CatalogService.getProduct(supabase, tenant.id, productId);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    if (error instanceof AppError && error.code === "VALIDATION_ERROR") notFound();
    throw error;
  }

  const [collections, selectedCollectionIds, images] = await Promise.all([
    CatalogService.listCollections(supabase, tenant.id),
    CatalogService.listProductCollectionIds(supabase, tenant.id, product.id),
    CatalogService.listProductImages(supabase, tenant.id, product.id),
  ]);

  const canManage = hasAnyRole(role, ["owner", "admin", "merchandiser"]);
  const canPreviewPublicly = tenant.status === "active" && product.status === "active";

  return (
    <div className="space-y-7">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Link
            href={`/dashboard/${tenant.slug}/products`}
            className="mb-4 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to products
          </Link>
          <p className="eyebrow">Product record</p>
          <h1 className="mt-2 truncate text-4xl leading-tight sm:text-5xl">{product.name}</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            SKU {product.sku} · {tenant.currency}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Badge
            variant={product.status === "active" ? "default" : "outline"}
            className="capitalize"
          >
            {product.status}
          </Badge>
          {canPreviewPublicly ? (
            <Link
              href={`/store/${tenant.slug}/products/${product.slug}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button size="sm" variant="outline" className="bg-white">
                View on storefront
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </Link>
          ) : null}
        </div>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
        <div className="min-w-0">
          {canManage ? (
            <ProductForm
              tenantSlug={tenant.slug}
              product={product}
              collections={collections}
              selectedCollectionIds={selectedCollectionIds}
            />
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="text-xl">Product details</CardTitle>
                <CardDescription>This record is read-only for your workspace role.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p>
                  <strong>Price:</strong>{" "}
                  {new Intl.NumberFormat("en", {
                    style: "currency",
                    currency: tenant.currency,
                  }).format(product.price)}
                </p>
                {product.compare_at_price !== null ? (
                  <p>
                    <strong>Compare-at price:</strong>{" "}
                    {new Intl.NumberFormat("en", {
                      style: "currency",
                      currency: tenant.currency,
                    }).format(product.compare_at_price)}
                  </p>
                ) : null}
                <p>
                  <strong>Inventory:</strong> {product.inventory_quantity}
                </p>
                <p>
                  <strong>Description:</strong> {product.description || "No description provided."}
                </p>
              </CardContent>
            </Card>
          )}
        </div>

        <div className="min-w-0 space-y-6">
          <QuickInventoryControl
            tenantSlug={tenant.slug}
            productId={product.id}
            currentQuantity={product.inventory_quantity}
            canManage={canManage}
          />
          <ProductImagesManager
            tenantSlug={tenant.slug}
            productId={product.id}
            productName={product.name}
            images={images}
            canManage={canManage}
          />
        </div>
      </div>
    </div>
  );
}
