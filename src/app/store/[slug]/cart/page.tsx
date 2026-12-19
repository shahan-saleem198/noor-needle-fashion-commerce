import Link from "next/link";
import { ArrowRight, Info, ShoppingBag } from "lucide-react";
import { notFound } from "next/navigation";
import { CartLineActions } from "@/components/storefront/cart-line-actions";
import { ClearCartButton } from "@/components/storefront/clear-cart-button";
import { CartFeedback } from "@/components/storefront/cart-feedback";
import { formatStorePrice, ProductPhoto } from "@/components/storefront/product-card";
import { StorefrontLayout } from "@/components/storefront/storefront-layout";
import { Button } from "@/components/ui/button";
import type { StoreCartSummary } from "@/domain/commerce/types";
import { getCartAvailabilityMessage } from "@/domain/commerce/cart-presentation";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { readCartSessionToken } from "@/services/cart-session";
import { CommerceService } from "@/services/commerce.service";
import { StorefrontService } from "@/services/storefront.service";

export const dynamic = "force-dynamic";
const emptyCart: StoreCartSummary = { items: [], item_count: 0, subtotal: 0, can_checkout: false };

export default async function StoreCartPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createServerSupabaseClient();
  const store = await StorefrontService.resolveStore(supabase, slug);
  if (!store) notFound();
  const [collections, token] = await Promise.all([
    StorefrontService.listCollections(supabase, store.id),
    readCartSessionToken(store.slug),
  ]);

  let sessionExpired = false;
  let cart: StoreCartSummary = emptyCart;
  if (token) {
    try {
      cart = await CommerceService.getCart(supabase, store.slug, token);
    } catch {
      sessionExpired = true;
      cart = emptyCart;
    }
  }

  const primaryImages = cart.items.length
    ? await StorefrontService.listPrimaryImagesByProduct(
        supabase,
        store.id,
        cart.items.map((item) => item.product_id),
      )
    : {};

  return (
    <StorefrontLayout store={store} collections={collections}>
      <div className="mx-auto max-w-5xl px-5 py-12 sm:px-8 sm:py-16">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="eyebrow">Your selection</p>
            <h1 className="mt-3 font-editorial text-4xl sm:text-5xl">Shopping bag</h1>
          </div>
          {cart.items.length > 0 ? <ClearCartButton storeSlug={store.slug} /> : null}
        </div>
        <CartFeedback />

        {sessionExpired ? (
          <div
            role="status"
            className="mt-6 flex items-start gap-3 border border-border bg-white px-4 py-3 text-xs leading-5 text-muted-foreground"
          >
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>Your previous cart session could not be restored. Add items again to start a fresh bag.</span>
          </div>
        ) : null}

        {cart.items.length === 0 ? (
          <section className="mt-10 border border-dashed border-border bg-white/70 px-6 py-14 text-center">
            <ShoppingBag className="mx-auto h-7 w-7 text-primary/70" aria-hidden="true" />
            <h2 className="mt-4 font-editorial text-2xl">Your bag is empty</h2>
            <p className="mt-2 text-sm text-muted-foreground">Items you add from this store will appear here.</p>
            <Link href={`/store/${store.slug}`}><Button className="mt-6 rounded-none">Continue browsing</Button></Link>
          </section>
        ) : (
          <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_19rem]">
            <div className="divide-y divide-border border-y border-border">
              {cart.items.map((item) => {
                const img = primaryImages[item.product_id];
                return (
                  <article key={item.product_id} className="grid grid-cols-[88px_minmax(0,1fr)] gap-4 py-5 sm:grid-cols-[112px_minmax(0,1fr)_auto] sm:gap-6">
                    <Link href={`/store/${store.slug}/products/${item.product_slug}`} className="aspect-[4/5] overflow-hidden bg-secondary/50">
                      <ProductPhoto imageUrl={img?.image_url} alt={img?.alt_text || item.name} className="h-full" />
                    </Link>
                    <div className="min-w-0">
                      <Link href={`/store/${store.slug}/products/${item.product_slug}`} className="font-editorial text-xl hover:text-primary">{item.name}</Link>
                      <p className="mt-1 text-xs text-muted-foreground">SKU {item.sku}</p>
                      <p className="mt-2 text-sm"><span className="sr-only">Unit price: </span>{formatStorePrice(item.unit_price, store.currency)} <span className="text-xs text-muted-foreground">each</span></p>
                      <p className={`mt-2 text-xs ${item.available ? "text-emerald-800" : "text-destructive"}`} role={item.available ? undefined : "alert"}>
                        {getCartAvailabilityMessage(item.quantity, item.inventory_quantity, item.available)}
                      </p>
                      <CartLineActions
                        storeSlug={store.slug}
                        productId={item.product_id}
                        productName={item.name}
                        quantity={item.quantity}
                        inventoryQuantity={item.inventory_quantity}
                      />
                    </div>
                    <div className="col-start-2 flex items-baseline justify-between gap-3 sm:col-start-auto sm:block sm:pt-1 sm:text-right">
                      <span className="text-xs text-muted-foreground">Line subtotal</span>
                      <span className="text-sm font-medium tabular-nums">{formatStorePrice(item.line_total, store.currency)}</span>
                    </div>
                  </article>
                );
              })}
            </div>

            <aside className="h-fit border border-border bg-white p-5 sm:p-6">
              <p className="eyebrow">Order summary</p>
              <div className="mt-5 flex justify-between text-sm"><span>Items in bag</span><span className="tabular-nums">{cart.item_count}</span></div>
              <div className="mt-4 flex justify-between border-t border-border pt-4 text-base font-medium"><span>Subtotal</span><span className="tabular-nums">{formatStorePrice(cart.subtotal, store.currency)}</span></div>
              <p className="mt-4 text-xs leading-5 text-muted-foreground">
                Prices and stock are revalidated server-side on every bag update and checkout. Guest bags remain stored per storefront in this browser session (cross-device cart merging is not configured in schema 0007).
              </p>
              {cart.can_checkout ? (
                <Link href={`/store/${store.slug}/checkout`}><Button className="mt-6 min-h-12 w-full rounded-none text-xs uppercase tracking-[0.14em]">Continue to checkout <ArrowRight className="ml-2 h-4 w-4" aria-hidden="true" /></Button></Link>
              ) : <p className="mt-6 border border-border bg-secondary/50 p-3 text-xs leading-5 text-foreground/80">Review unavailable items or quantities before checkout.</p>}
              <Link href={`/store/${store.slug}`} className="mt-4 block text-center text-xs text-muted-foreground underline underline-offset-4">Continue browsing</Link>
            </aside>
          </div>
        )}
      </div>
    </StorefrontLayout>
  );
}
