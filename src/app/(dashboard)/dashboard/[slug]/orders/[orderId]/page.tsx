import Link from "next/link";
import { notFound } from "next/navigation";
import { OrderStatusControl } from "@/components/dashboard/order-status-control";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { OrderStatus } from "@/domain/commerce/types";
import { hasAnyRole } from "@/domain/tenant/rbac";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { CommerceService } from "@/services/commerce.service";

export const dynamic = "force-dynamic";

const allowedTransitions: Record<OrderStatus, OrderStatus[]> = {
  awaiting_payment: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

function money(amount: number, currency: string) {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(amount)); }
  catch { return `${currency} ${Number(amount).toFixed(2)}`; }
}

export default async function MerchantOrderDetailsPage({
  params,
}: {
  params: Promise<{ slug: string; orderId: string }>;
}) {
  const { slug, orderId } = await params;
  const context = await requireTenantContext(slug);
  if (!hasAnyRole(context.role, ["owner", "admin", "merchandiser", "support"])) notFound();
  const order = await CommerceService.getMerchantOrder(context.supabase, context.tenant.id, orderId);
  const nextStatuses = allowedTransitions[order.status];

  return (
    <div className="space-y-7 sm:space-y-9">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="eyebrow">Order details</p><h1 className="mt-2 font-editorial text-4xl sm:text-5xl">{order.order_number}</h1><p className="mt-3 text-sm text-muted-foreground">Placed {new Date(order.created_at).toLocaleString()}</p></div>
        <Link href={`/dashboard/${context.tenant.slug}/orders`}><Button variant="outline" className="bg-white">All orders</Button></Link>
      </header>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Card><CardHeader><p className="eyebrow">Items</p><CardTitle className="mt-2 text-2xl">Order contents</CardTitle><CardDescription>Names, SKUs, and prices are captured as order-time snapshots.</CardDescription></CardHeader><CardContent className="pt-0">
            <ul className="divide-y divide-border border-y border-border">
              {order.items.map((item, index) => <li key={`${item.sku}-${index}`} className="flex justify-between gap-5 py-4 text-sm"><span>{item.product_name}<span className="ml-2 text-muted-foreground">× {item.quantity}</span><span className="mt-1 block text-xs text-muted-foreground">SKU {item.sku} · {money(item.unit_price, order.currency)} each</span></span><span className="shrink-0 tabular-nums">{money(item.line_total, order.currency)}</span></li>)}
            </ul>
            <div className="mt-4 flex justify-between text-sm"><span>Subtotal</span><span>{money(order.subtotal, order.currency)}</span></div>
            <div className="mt-2 flex justify-between font-medium"><span>Total request value</span><span>{money(order.total_amount, order.currency)}</span></div>
            <p className="mt-2 text-xs text-muted-foreground">Shipping and taxes are not configured.</p>
          </CardContent></Card>
          <Card><CardHeader><p className="eyebrow">Customer</p><CardTitle className="mt-2 text-2xl">{order.customer_name}</CardTitle></CardHeader><CardContent className="space-y-2 pt-0 text-sm"><p><a className="underline underline-offset-4" href={`mailto:${order.customer_email}`}>{order.customer_email}</a></p><p>{order.customer_phone}</p><address className="not-italic leading-6 text-muted-foreground">{order.address_line1}{order.address_line2 ? <>, {order.address_line2}</> : null}<br />{order.city}{order.region ? `, ${order.region}` : ""} {order.postal_code}<br />{order.country_code}</address></CardContent></Card>
        </div>
        <aside className="space-y-6">
          <Card><CardHeader><p className="eyebrow">Status</p><CardTitle className="mt-2 text-xl">Order progress</CardTitle></CardHeader><CardContent className="space-y-5 pt-0"><div className="flex flex-wrap gap-2"><Badge className="capitalize">{order.status.replaceAll("_", " ")}</Badge><Badge variant="outline">Payment: not configured</Badge></div><p className="text-xs leading-5 text-muted-foreground">Payment remains unpaid and cannot be changed from this dashboard.</p><OrderStatusControl tenantSlug={context.tenant.slug} orderId={order.id} nextStatuses={nextStatuses} /></CardContent></Card>
        </aside>
      </div>
    </div>
  );
}
