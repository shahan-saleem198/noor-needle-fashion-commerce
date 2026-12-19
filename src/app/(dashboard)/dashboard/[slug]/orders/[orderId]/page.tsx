import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Info } from "lucide-react";
import { OrderStatusControl } from "@/components/dashboard/order-status-control";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  ALLOWED_ORDER_TRANSITIONS,
  getFulfillmentLabel,
} from "@/domain/commerce/types";
import { AppError } from "@/domain/common/errors";
import { hasAnyRole } from "@/domain/tenant/rbac";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { CommerceService } from "@/services/commerce.service";

export const dynamic = "force-dynamic";

function money(amount: number, currency: string) {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).format(Number(amount));
  } catch {
    return `${currency} ${Number(amount).toFixed(2)}`;
  }
}

export default async function MerchantOrderDetailsPage({
  params,
}: {
  params: Promise<{ slug: string; orderId: string }>;
}) {
  const { slug, orderId } = await params;
  const context = await requireTenantContext(slug);
  if (!hasAnyRole(context.role, ["owner", "admin", "merchandiser", "support"])) notFound();

  let order;
  try {
    order = await CommerceService.getMerchantOrder(context.supabase, context.tenant.id, orderId);
  } catch (error) {
    if (error instanceof AppError && (error.code === "NOT_FOUND" || error.code === "VALIDATION_ERROR")) {
      notFound();
    }
    throw error;
  }

  const nextStatuses = ALLOWED_ORDER_TRANSITIONS[order.status];
  const paymentConfigured = order.payment_status !== "not_configured";

  return (
    <div className="space-y-7 sm:space-y-9">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Link
            href={`/dashboard/${context.tenant.slug}/orders`}
            className="mb-4 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            All orders
          </Link>
          <p className="eyebrow">Order details</p>
          <h1 className="mt-2 truncate font-editorial text-4xl sm:text-5xl">{order.order_number}</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Placed {new Date(order.created_at).toLocaleString()}
          </p>
        </div>
        <Link href={`/dashboard/${context.tenant.slug}/orders`}>
          <Button variant="outline" className="bg-white">
            All orders
          </Button>
        </Link>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <p className="eyebrow">Items</p>
              <CardTitle className="mt-2 text-2xl">Order contents</CardTitle>
              <CardDescription>
                Names, SKUs, and prices are captured as immutable order-time snapshots.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <ul className="divide-y divide-border border-y border-border">
                {order.items.map((item, index) => (
                  <li key={`${item.sku}-${index}`} className="flex flex-wrap justify-between gap-4 py-4 text-sm sm:flex-nowrap">
                    <span className="min-w-0">
                      <span className="font-medium text-foreground">{item.product_name}</span>
                      <span className="ml-2 text-muted-foreground">× {item.quantity}</span>
                      <span className="mt-1 block text-xs text-muted-foreground">
                        SKU {item.sku} · {money(item.unit_price, order.currency)} each
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums font-medium">
                      {money(item.line_total, order.currency)}
                    </span>
                  </li>
                ))}
              </ul>

              <dl className="mt-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Subtotal</dt>
                  <dd className="tabular-nums">{money(order.subtotal, order.currency)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">
                    Shipping <span className="text-xs">(not configured)</span>
                  </dt>
                  <dd className="tabular-nums">{money(order.shipping_amount, order.currency)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">
                    Tax <span className="text-xs">(not configured)</span>
                  </dt>
                  <dd className="tabular-nums">{money(order.tax_amount, order.currency)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-muted-foreground">Discounts</dt>
                  <dd className="text-xs text-muted-foreground">Not supported in current schema</dd>
                </div>
                <div className="flex justify-between border-t border-border pt-3 text-base font-medium">
                  <dt>Total</dt>
                  <dd className="tabular-nums">{money(order.total_amount, order.currency)}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <p className="eyebrow">Customer &amp; delivery</p>
              <CardTitle className="mt-2 text-2xl">{order.customer_name}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 pt-0 text-sm">
              <div>
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  Contact
                </p>
                <p className="mt-1">
                  <a className="underline underline-offset-4 hover:text-primary" href={`mailto:${order.customer_email}`}>
                    {order.customer_email}
                  </a>
                </p>
                <p className="mt-0.5 text-muted-foreground">{order.customer_phone}</p>
              </div>

              <div className="border-t border-border/70 pt-3">
                <p className="text-xs font-medium uppercase tracking-[0.12em] text-muted-foreground">
                  Delivery address
                </p>
                <address className="mt-1 not-italic leading-6 text-foreground">
                  {order.address_line1}
                  {order.address_line2 ? <>, {order.address_line2}</> : null}
                  <br />
                  {order.city}
                  {order.region ? `, ${order.region}` : ""} {order.postal_code}
                  <br />
                  {order.country_code}
                </address>
              </div>
            </CardContent>
          </Card>
        </div>

        <aside className="min-w-0 space-y-6">
          <Card>
            <CardHeader>
              <p className="eyebrow">Lifecycle</p>
              <CardTitle className="mt-2 text-xl">Status &amp; fulfilment</CardTitle>
            </CardHeader>
            <CardContent className="space-y-5 pt-0">
              <div className="space-y-3 rounded-xl border border-border bg-secondary/35 p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Order status</span>
                  <Badge variant={order.status === "cancelled" ? "outline" : "default"} className="capitalize">
                    {order.status.replaceAll("_", " ")}
                  </Badge>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Fulfilment</span>
                  <span className="font-medium text-foreground">{getFulfillmentLabel(order.status)}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-muted-foreground">Payment</span>
                  <Badge variant="outline" className="capitalize">
                    {order.payment_status.replaceAll("_", " ")}
                  </Badge>
                </div>
                {order.payment_provider || order.payment_reference ? (
                  <div className="border-t border-border pt-2 text-[0.7rem] text-muted-foreground">
                    {order.payment_provider ? <p>Provider: {order.payment_provider}</p> : null}
                    {order.payment_reference ? <p>Reference: {order.payment_reference}</p> : null}
                  </div>
                ) : null}
              </div>

              {!paymentConfigured ? (
                <div className="flex items-start gap-2 rounded-xl border border-border bg-white p-3 text-xs leading-5 text-muted-foreground">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                  <span>
                    Payment integration is not configured; this order remains unpaid and payment
                    status cannot be marked paid from the merchant dashboard. Shipping carrier
                    tracking is also not configured.
                  </span>
                </div>
              ) : null}

              <OrderStatusControl
                tenantSlug={context.tenant.slug}
                orderId={order.id}
                nextStatuses={nextStatuses}
              />
            </CardContent>
          </Card>
        </aside>
      </div>
    </div>
  );
}
