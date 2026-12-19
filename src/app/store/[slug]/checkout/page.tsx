import Link from "next/link";
import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { CheckoutForm } from "@/components/storefront/checkout-form";
import { StorefrontLayout } from "@/components/storefront/storefront-layout";
import { formatStorePrice } from "@/components/storefront/product-card";
import { Button } from "@/components/ui/button";
import type { StoreCartSummary } from "@/domain/commerce/types";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { readCartSessionToken } from "@/services/cart-session";
import { CommerceService } from "@/services/commerce.service";
import { StorefrontService } from "@/services/storefront.service";

export const dynamic = "force-dynamic";

export default async function StoreCheckoutPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createServerSupabaseClient();
  const store = await StorefrontService.resolveStore(supabase, slug);
  if (!store) notFound();
  const [collections, token] = await Promise.all([
    StorefrontService.listCollections(supabase, store.id),
    readCartSessionToken(store.slug),
  ]);
  if (!token) redirect(`/store/${store.slug}/cart`);
  let cart: StoreCartSummary;
  try {
    cart = await CommerceService.getCart(supabase, store.slug, token);
  } catch {
    redirect(`/store/${store.slug}/cart`);
  }
  if (cart.items.length === 0) redirect(`/store/${store.slug}/cart`);

  return (
    <StorefrontLayout store={store} collections={collections}>
      <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8 sm:py-16">
        <p className="eyebrow">Complete your order request</p>
        <h1 className="mt-3 font-editorial text-4xl sm:text-5xl">Delivery details</h1>
        <div className="mt-9 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
          <section className="border border-border bg-white p-5 sm:p-8">
            <CheckoutForm storeSlug={store.slug} idempotencyKey={randomUUID()} canCheckout={cart.can_checkout} />
          </section>
          <aside className="h-fit border border-border bg-white p-5 sm:p-6">
            <p className="eyebrow">Order summary · {cart.item_count} {cart.item_count === 1 ? "item" : "items"}</p>
            <ul className="mt-5 divide-y divide-border border-y border-border">
              {cart.items.map((item) => (
                <li key={item.product_id} className="flex justify-between gap-4 py-3 text-sm">
                  <span className="min-w-0">{item.name}<span className="ml-1 text-muted-foreground">× {item.quantity}</span><span className="mt-1 block text-xs text-muted-foreground">{formatStorePrice(item.unit_price, store.currency)} each</span></span>
                  <span className="shrink-0 tabular-nums">{formatStorePrice(item.line_total, store.currency)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="tabular-nums">{formatStorePrice(cart.subtotal, store.currency)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Shipping <span className="text-xs">(not configured)</span></span>
                <span className="text-xs text-muted-foreground">Not calculated</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Tax <span className="text-xs">(not configured)</span></span>
                <span className="text-xs text-muted-foreground">Not calculated</span>
              </div>
            </div>
            <p className="mt-3 text-xs leading-5 text-muted-foreground">Shipping and tax are not configured or included in the item subtotal. The database rechecks active product status, live unit prices, and available stock atomically when you submit.</p>
            {!cart.can_checkout ? <div className="mt-5 border border-destructive/30 bg-destructive/5 p-3 text-xs leading-5 text-destructive" role="alert">One or more items are currently unavailable. Update your bag before continuing.</div> : null}
            <Link href={`/store/${store.slug}/cart`}><Button variant="outline" className="mt-5 w-full rounded-none bg-white">Return to bag</Button></Link>
          </aside>
        </div>
      </div>
    </StorefrontLayout>
  );
}
