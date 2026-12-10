import Link from "next/link";
import { notFound } from "next/navigation";
import { StorefrontLayout } from "@/components/storefront/storefront-layout";
import { formatStorePrice } from "@/components/storefront/product-card";
import { Button } from "@/components/ui/button";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { readCartSessionToken } from "@/services/cart-session";
import { CommerceService } from "@/services/commerce.service";
import { StorefrontService } from "@/services/storefront.service";

export const dynamic = "force-dynamic";

export default async function CustomerOrderPage({
  params,
}: {
  params: Promise<{ slug: string; orderNumber: string }>;
}) {
  const { slug, orderNumber } = await params;
  const supabase = await createServerSupabaseClient();
  const store = await StorefrontService.resolveStore(supabase, slug);
  if (!store) notFound();
  const token = await readCartSessionToken(store.slug);
  if (!token) notFound();
  const [collections, order] = await Promise.all([
    StorefrontService.listCollections(supabase, store.id),
    CommerceService.getCustomerOrder(supabase, store.slug, orderNumber, token),
  ]);
  if (!order) notFound();

  return (
    <StorefrontLayout store={store} collections={collections}>
      <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
        <section className="border border-border bg-white p-6 sm:p-10">
          <p className="eyebrow">Order request received</p>
          <h1 className="mt-3 font-editorial text-4xl sm:text-5xl">Thank you, {order.customer_name}.</h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">Order {order.order_number} is recorded as <span className="font-medium text-foreground">{order.status.replaceAll("_", " ")}</span>. No payment was taken. Online payment is not configured.</p>
          <div className="mt-8 grid gap-8 border-y border-border py-6 sm:grid-cols-2">
            <div><p className="eyebrow">Payment status</p><p className="mt-2 text-sm">Not configured — unpaid</p></div>
            <div><p className="eyebrow">Contact</p><p className="mt-2 text-sm">{order.customer_email}</p><p className="mt-1 text-sm text-muted-foreground">{order.customer_phone}</p></div>
          </div>
          <div className="mt-7">
            <p className="eyebrow">Items</p>
            <ul className="mt-3 divide-y divide-border border-y border-border">
              {order.items.map((item, index) => (
                <li key={`${item.sku}-${index}`} className="flex justify-between gap-4 py-3 text-sm">
                  <span>{item.product_name}<span className="ml-2 text-muted-foreground">× {item.quantity}</span><span className="mt-1 block text-xs text-muted-foreground">SKU {item.sku}</span></span>
                  <span className="shrink-0 tabular-nums">{formatStorePrice(item.line_total, order.currency)}</span>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex justify-between font-medium"><span>Total request value</span><span>{formatStorePrice(order.total, order.currency)}</span></div>
            <p className="mt-2 text-xs text-muted-foreground">Shipping and taxes are not configured.</p>
          </div>
          <div className="mt-7 rounded-lg bg-secondary/60 p-4 text-xs leading-5 text-muted-foreground">
            Delivery address: {order.address_line1}{order.address_line2 ? `, ${order.address_line2}` : ""}, {order.city}{order.region ? `, ${order.region}` : ""} {order.postal_code}, {order.country_code}
          </div>
          <Link href={`/store/${store.slug}`}><Button className="mt-7 rounded-none">Return to the store</Button></Link>
        </section>
      </div>
    </StorefrontLayout>
  );
}
