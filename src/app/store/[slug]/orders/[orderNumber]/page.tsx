import Link from "next/link";
import { notFound } from "next/navigation";
import { Info, Mail } from "lucide-react";
import { StorefrontLayout } from "@/components/storefront/storefront-layout";
import { formatStorePrice } from "@/components/storefront/product-card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { describePaymentStatus } from "@/domain/commerce/payment-provider";
import { getFulfillmentLabel } from "@/domain/commerce/types";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { readCartSessionToken } from "@/services/cart-session";
import { CommerceService } from "@/services/commerce.service";
import { getEmailNotificationStatus } from "@/services/notifications/email-provider";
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

  const paymentInfo = describePaymentStatus(order.payment_status);
  const emailInfo = getEmailNotificationStatus();
  const receiptPath = `/store/${store.slug}/orders/${order.order_number}`;

  return (
    <StorefrontLayout store={store} collections={collections}>
      <div className="mx-auto max-w-3xl px-5 py-12 sm:px-8 sm:py-16">
        <section className="border border-border bg-white p-6 sm:p-10">
          <div className="flex flex-wrap items-center gap-2">
            <p className="eyebrow" role="status" aria-live="polite" aria-atomic="true">Order request received</p>
            <Badge variant={order.status === "cancelled" ? "outline" : "default"} className="capitalize">
              {order.status.replaceAll("_", " ")}
            </Badge>
          </div>
          <h1 className="mt-3 font-editorial text-4xl sm:text-5xl">Thank you, {order.customer_name}.</h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-muted-foreground">
            Order reference <strong className="font-mono text-foreground">{order.order_number}</strong>{" "}
            was placed on {new Date(order.created_at).toLocaleString()}.
          </p>

          <div className="mt-8 grid gap-6 border-y border-border py-6 sm:grid-cols-3">
            <div>
              <p className="eyebrow">Order &amp; fulfilment</p>
              <p className="mt-2 text-sm font-medium capitalize text-foreground">
                {order.status.replaceAll("_", " ")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">{getFulfillmentLabel(order.status)}</p>
            </div>
            <div>
              <p className="eyebrow">Payment status</p>
              <p className="mt-2 text-sm font-medium text-foreground">{paymentInfo.label}</p>
              <p className="mt-1 text-xs text-muted-foreground">{paymentInfo.description}</p>
            </div>
            <div>
              <p className="eyebrow">Contact</p>
              <p className="mt-2 break-all text-sm">{order.customer_email}</p>
              <p className="mt-1 text-xs text-muted-foreground">{order.customer_phone}</p>
            </div>
          </div>

          <div className="mt-7">
            <p className="eyebrow">Items</p>
            <ul className="mt-3 divide-y divide-border border-y border-border">
              {order.items.map((item, index) => (
                <li key={`${item.sku}-${index}`} className="flex flex-wrap justify-between gap-4 py-3 text-sm sm:flex-nowrap">
                  <span>
                    {item.product_name}
                    <span className="ml-2 text-muted-foreground">× {item.quantity}</span>
                    <span className="mt-1 block text-xs text-muted-foreground">
                      SKU {item.sku} · {formatStorePrice(item.unit_price, order.currency)} each
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">{formatStorePrice(item.line_total, order.currency)}</span>
                </li>
              ))}
            </ul>

            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Subtotal</dt>
                <dd className="tabular-nums">{formatStorePrice(order.subtotal, order.currency)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Shipping <span className="text-xs">(not configured)</span></dt>
                <dd className="text-xs text-muted-foreground">Not calculated</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Tax <span className="text-xs">(not configured)</span></dt>
                <dd className="text-xs text-muted-foreground">Not calculated</dd>
              </div>
              <div className="flex justify-between border-t border-border pt-3 text-base font-medium">
                <dt>Recorded request value</dt>
                <dd className="tabular-nums">{formatStorePrice(order.total, order.currency)}</dd>
              </div>
            </dl>
          </div>

          <div className="mt-7 rounded-lg bg-secondary/60 p-4 text-xs leading-5 text-muted-foreground">
            <p className="font-medium text-foreground">Delivery address</p>
            <p className="mt-1">
              {order.address_line1}
              {order.address_line2 ? `, ${order.address_line2}` : ""}, {order.city}
              {order.region ? `, ${order.region}` : ""} {order.postal_code}, {order.country_code}
            </p>
          </div>

          <div className="mt-5 space-y-3">
            <div className="flex items-start gap-3 rounded-lg border border-border bg-white p-3.5 text-xs leading-5 text-muted-foreground">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="font-medium text-foreground">{emailInfo.label}</p>
                <p className="mt-0.5">{emailInfo.description}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-lg border border-border bg-white p-3.5 text-xs leading-5 text-muted-foreground">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <p className="font-medium text-foreground">Order receipt link (session-verified)</p>
                <p className="mt-0.5 break-all font-mono text-foreground">{receiptPath}</p>
              </div>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={`/store/${store.slug}`}>
              <Button className="rounded-none">Continue shopping</Button>
            </Link>
            <Link href="/account/orders">
              <Button variant="outline" className="rounded-none bg-white">
                Order lookup &amp; account
              </Button>
            </Link>
          </div>
        </section>
      </div>
    </StorefrontLayout>
  );
}
