import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getInventoryAvailabilityLabel } from "@/domain/commerce/inventory-availability";
import { ProductGallery } from "@/components/storefront/product-gallery";
import { AddToCartButton } from "@/components/storefront/add-to-cart-button";
import { StorefrontLayout } from "@/components/storefront/storefront-layout";
import { formatStorePrice } from "@/components/storefront/product-card";
import { getPublicEnv } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { StorefrontService } from "@/services/storefront.service";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; productSlug: string }>;
}): Promise<Metadata> {
  const { slug, productSlug } = await params;
  const supabase = await createServerSupabaseClient();
  const store = await StorefrontService.resolveStore(supabase, slug);
  if (!store) return { title: "Product not found" };
  const product = await StorefrontService.getProductBySlug(supabase, store.id, productSlug);
  if (!product) return { title: store.name };

  const { NEXT_PUBLIC_APP_URL } = getPublicEnv();
  const canonical = `${NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/store/${store.slug}/products/${product.slug}`;
  return {
    title: `${product.name} | ${store.name}`,
    description: product.description || `${product.name} from ${store.name}.`,
    alternates: { canonical },
    icons: store.branding.faviconUrl ? { icon: store.branding.faviconUrl } : undefined,
  };
}

export default async function StorefrontProductPage({
  params,
}: {
  params: Promise<{ slug: string; productSlug: string }>;
}) {
  const { slug, productSlug } = await params;
  const supabase = await createServerSupabaseClient();
  const store = await StorefrontService.resolveStore(supabase, slug);
  if (!store) notFound();

  const [collections, product] = await Promise.all([
    StorefrontService.listCollections(supabase, store.id),
    StorefrontService.getProductBySlug(supabase, store.id, productSlug),
  ]);
  if (!product) notFound();

  return (
    <StorefrontLayout store={store} collections={collections}>
      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8 sm:py-12">
        <nav className="mb-7 text-xs uppercase tracking-[0.12em] text-muted-foreground" aria-label="Breadcrumb">
          <Link href={`/store/${store.slug}`} className="hover:text-primary">{store.name}</Link><span className="mx-2">/</span><span>{product.name}</span>
        </nav>
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1.05fr)_minmax(20rem,0.8fr)] lg:gap-16">
          <ProductGallery name={product.name} images={product.images} />
          <section className="lg:sticky lg:top-28">
            {product.collections.length ? <p className="eyebrow">{product.collections.map((collection, index) => <span key={collection.slug}>{index ? " · " : ""}<Link href={`/store/${store.slug}/collections/${collection.slug}`} className="hover:text-primary">{collection.name}</Link></span>)}</p> : <p className="eyebrow">{store.name}</p>}
            <h1 className="mt-4 font-editorial text-4xl leading-tight sm:text-5xl">{product.name}</h1>
            <div className="mt-5 flex flex-wrap items-end gap-4" aria-label="Product pricing">
              <div>
                <p className="text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">Price</p>
                <p className="mt-1 text-lg font-medium tabular-nums">{formatStorePrice(product.price, store.currency)}</p>
              </div>
              {product.compare_at_price !== null && product.compare_at_price > product.price ? (
                <div>
                  <p className="text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">Compare at</p>
                  <p className="mt-1 text-sm tabular-nums text-muted-foreground line-through">
                    {formatStorePrice(product.compare_at_price, store.currency)}
                  </p>
                </div>
              ) : null}
            </div>
            <div className="mt-6 flex items-center gap-2 text-sm">
              <span className={`h-2 w-2 rounded-full ${product.inventory_quantity > 0 ? "bg-emerald-700" : "bg-muted-foreground"}`} aria-hidden="true" />
              <span>{getInventoryAvailabilityLabel(product.inventory_quantity)}</span>
            </div>
            <div className="mt-8 border-y border-border/80 py-5">
              <p className="eyebrow">Product details</p>
              <p className="mt-3 whitespace-pre-line text-sm leading-7 text-muted-foreground">{product.description || "No product description has been provided."}</p>
              <p className="mt-5 text-xs text-muted-foreground">SKU <span className="ml-2 font-medium tracking-wide text-foreground">{product.sku}</span></p>
            </div>
            <AddToCartButton storeSlug={store.slug} productId={product.id} availableQuantity={product.inventory_quantity} />
          </section>
        </div>
      </div>
    </StorefrontLayout>
  );
}
