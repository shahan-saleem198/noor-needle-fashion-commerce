import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, ClipboardList } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { hasAnyRole } from "@/domain/tenant/rbac";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { CommerceService } from "@/services/commerce.service";

export const dynamic = "force-dynamic";

function money(amount: number, currency: string) {
  try { return new Intl.NumberFormat(undefined, { style: "currency", currency }).format(Number(amount)); }
  catch { return `${currency} ${Number(amount).toFixed(2)}`; }
}

export default async function MerchantOrdersPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const context = await requireTenantContext(slug);
  if (!hasAnyRole(context.role, ["owner", "admin", "merchandiser", "support"])) notFound();
  const orders = await CommerceService.listMerchantOrders(context.supabase, context.tenant.id);

  return (
    <div className="space-y-7 sm:space-y-9">
      <header className="border-b border-border pb-6">
        <p className="eyebrow">Commerce</p>
        <h1 className="mt-2 font-editorial text-4xl sm:text-5xl">Orders</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">Review customer order requests for this workspace. Payment is not configured in this build.</p>
      </header>
      <Card>
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div><p className="eyebrow">Order management</p><CardTitle className="mt-2 text-2xl">Recent orders</CardTitle><CardDescription className="mt-2">Showing up to 100 orders from this workspace.</CardDescription></div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary"><ClipboardList className="h-5 w-5" aria-hidden="true" /></span>
        </CardHeader>
        <CardContent className="pt-0">
          {orders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-5 py-12 text-center"><ClipboardList className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" /><p className="mt-3 font-medium">No orders yet</p><p className="mt-1 text-sm text-muted-foreground">Customer order requests will appear here.</p></div>
          ) : (
            <div className="overflow-x-auto"><Table><TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Customer</TableHead><TableHead>Status</TableHead><TableHead>Payment</TableHead><TableHead>Total</TableHead><TableHead className="text-right">Details</TableHead></TableRow></TableHeader><TableBody>{orders.map((order) => (
              <TableRow key={order.id}>
                <TableCell className="whitespace-nowrap"><Link href={`/dashboard/${context.tenant.slug}/orders/${order.id}`} className="font-medium text-primary underline-offset-4 hover:underline">{order.order_number}</Link><span className="mt-1 block text-xs text-muted-foreground">{new Date(order.created_at).toLocaleDateString()}</span></TableCell>
                <TableCell className="min-w-[180px]">{order.customer_name}<span className="mt-1 block text-xs text-muted-foreground">{order.customer_email}</span></TableCell>
                <TableCell><Badge variant={order.status === "cancelled" ? "outline" : "secondary"} className="capitalize">{order.status.replaceAll("_", " ")}</Badge></TableCell>
                <TableCell><Badge variant="outline">Not configured</Badge></TableCell>
                <TableCell className="whitespace-nowrap tabular-nums">{money(order.total_amount, order.currency)}</TableCell>
                <TableCell className="text-right"><Link href={`/dashboard/${context.tenant.slug}/orders/${order.id}`} aria-label={`Open order ${order.order_number}`}><ArrowRight className="ml-auto h-4 w-4" aria-hidden="true" /></Link></TableCell>
              </TableRow>
            ))}</TableBody></Table></div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
