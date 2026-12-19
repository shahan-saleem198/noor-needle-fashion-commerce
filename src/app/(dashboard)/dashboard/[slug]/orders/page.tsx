import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, ClipboardList } from "lucide-react";
import { OrdersFilterBar } from "@/components/dashboard/orders-filter-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { orderQuerySchema } from "@/domain/commerce/schemas";
import { getFulfillmentLabel, type OrderListQuery } from "@/domain/commerce/types";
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

function formatDate(isoDate: string): string {
  try {
    return new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(isoDate));
  } catch {
    return isoDate;
  }
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function buildOrdersPageHref(slug: string, query: OrderListQuery, page: number): string {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.status !== "all") params.set("status", query.status);
  if (query.dateFrom) params.set("dateFrom", query.dateFrom);
  if (query.dateTo) params.set("dateTo", query.dateTo);
  if (query.sort !== "newest") params.set("sort", query.sort);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/dashboard/${slug}/orders?${qs}` : `/dashboard/${slug}/orders`;
}

export default async function MerchantOrdersPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, rawSearchParams] = await Promise.all([params, searchParams]);
  const parsedQueryResult = orderQuerySchema.safeParse({
    search: firstParam(rawSearchParams.search),
    status: firstParam(rawSearchParams.status),
    dateFrom: firstParam(rawSearchParams.dateFrom),
    dateTo: firstParam(rawSearchParams.dateTo),
    sort: firstParam(rawSearchParams.sort),
    page: firstParam(rawSearchParams.page),
  });
  const query: OrderListQuery = parsedQueryResult.success
    ? parsedQueryResult.data
    : orderQuerySchema.parse({});

  const context = await requireTenantContext(slug);
  if (!hasAnyRole(context.role, ["owner", "admin", "merchandiser", "support"])) notFound();

  const paginated = await CommerceService.listMerchantOrdersFiltered(
    context.supabase,
    context.tenant.id,
    query,
  );

  const hasFilters =
    Boolean(query.search) ||
    query.status !== "all" ||
    Boolean(query.dateFrom) ||
    Boolean(query.dateTo);

  return (
    <div className="space-y-7 sm:space-y-9">
      <header className="border-b border-border pb-6">
        <Link
          href={`/dashboard/${context.tenant.slug}`}
          className="mb-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Vendor overview
        </Link>
        <p className="eyebrow">Commerce</p>
        <h1 className="mt-2 font-editorial text-4xl sm:text-5xl">Orders</h1>
        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
          Review customer order requests and manage workspace fulfilment states. Online payment and
          carrier integrations are not configured in this build.
        </p>
      </header>

      <Card className="min-w-0">
        <CardHeader className="flex flex-row items-start justify-between gap-4">
          <div>
            <p className="eyebrow">Order management</p>
            <CardTitle className="mt-2 text-2xl">Workspace orders</CardTitle>
            <CardDescription className="mt-2">
              {paginated.total} {paginated.total === 1 ? "matching order" : "matching orders"}
            </CardDescription>
          </div>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
            <ClipboardList className="h-5 w-5" aria-hidden="true" />
          </span>
        </CardHeader>

        <CardContent className="space-y-4 pt-0">
          <OrdersFilterBar tenantSlug={context.tenant.slug} query={query} />

          {paginated.items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-5 py-12 text-center">
              <ClipboardList className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
              <p className="mt-3 font-medium text-foreground">
                {hasFilters ? "No orders match your filters" : "No orders yet"}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {hasFilters
                  ? "Try widening your date range, changing order status, or clearing search."
                  : "Customer order requests will appear here."}
              </p>
              {hasFilters ? (
                <Link href={`/dashboard/${context.tenant.slug}/orders`}>
                  <Button variant="outline" size="sm" className="mt-4 bg-white">
                    Clear all filters
                  </Button>
                </Link>
              ) : null}
            </div>
          ) : (
            <>
              {/* Mobile Order Cards */}
              <ul className="space-y-3 md:hidden">
                {paginated.items.map((order) => (
                  <li key={order.id} className="rounded-xl border border-border bg-white p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          href={`/dashboard/${context.tenant.slug}/orders/${order.id}`}
                          className="font-medium text-primary underline-offset-4 hover:underline"
                        >
                          {order.order_number}
                        </Link>
                        <p className="mt-1 truncate text-sm font-medium text-foreground">
                          {order.customer_name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">{order.customer_email}</p>
                      </div>
                      <span className="shrink-0 font-medium tabular-nums text-foreground">
                        {money(order.total_amount, order.currency)}
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3">
                      <Badge
                        variant={order.status === "cancelled" ? "outline" : "secondary"}
                        className="capitalize"
                      >
                        {order.status.replaceAll("_", " ")}
                      </Badge>
                      <Badge variant="outline" className="capitalize">
                        Payment: {order.payment_status.replaceAll("_", " ")}
                      </Badge>
                    </div>

                    <div className="mt-3 flex items-center justify-between border-t border-border/70 pt-3 text-xs text-muted-foreground">
                      <span>{formatDate(order.created_at)}</span>
                      <Link
                        href={`/dashboard/${context.tenant.slug}/orders/${order.id}`}
                        className="inline-flex items-center gap-1 font-medium text-primary"
                      >
                        Open order
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>

              {/* Desktop Table */}
              <div className="hidden overflow-x-auto md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order</TableHead>
                      <TableHead>Customer</TableHead>
                      <TableHead>Order &amp; Fulfilment</TableHead>
                      <TableHead>Payment</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead className="text-right">Details</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {paginated.items.map((order) => (
                      <TableRow key={order.id}>
                        <TableCell className="whitespace-nowrap">
                          <Link
                            href={`/dashboard/${context.tenant.slug}/orders/${order.id}`}
                            className="font-medium text-primary underline-offset-4 hover:underline"
                          >
                            {order.order_number}
                          </Link>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {formatDate(order.created_at)}
                          </span>
                        </TableCell>
                        <TableCell className="min-w-[180px]">
                          {order.customer_name}
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {order.customer_email}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={order.status === "cancelled" ? "outline" : "secondary"}
                            className="capitalize"
                          >
                            {order.status.replaceAll("_", " ")}
                          </Badge>
                          <span className="mt-1 block text-xs text-muted-foreground">
                            {getFulfillmentLabel(order.status)}
                          </span>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="capitalize">
                            {order.payment_status.replaceAll("_", " ")}
                          </Badge>
                        </TableCell>
                        <TableCell className="whitespace-nowrap tabular-nums">
                          {money(order.total_amount, order.currency)}
                        </TableCell>
                        <TableCell className="text-right">
                          <Link
                            href={`/dashboard/${context.tenant.slug}/orders/${order.id}`}
                            aria-label={`Open order ${order.order_number}`}
                          >
                            <ArrowRight className="ml-auto h-4 w-4" aria-hidden="true" />
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {paginated.totalPages > 1 ? (
                <nav
                  aria-label="Orders pagination"
                  className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground"
                >
                  <span>
                    Page {paginated.page} of {paginated.totalPages} ({paginated.total} total)
                  </span>
                  <div className="flex gap-2">
                    {paginated.page > 1 ? (
                      <Link href={buildOrdersPageHref(context.tenant.slug, query, paginated.page - 1)}>
                        <Button size="sm" variant="outline" className="bg-white">
                          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                          Previous
                        </Button>
                      </Link>
                    ) : (
                      <Button size="sm" variant="outline" className="bg-white" disabled>
                        <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                        Previous
                      </Button>
                    )}
                    {paginated.page < paginated.totalPages ? (
                      <Link href={buildOrdersPageHref(context.tenant.slug, query, paginated.page + 1)}>
                        <Button size="sm" variant="outline" className="bg-white">
                          Next
                          <ChevronRight className="h-4 w-4" aria-hidden="true" />
                        </Button>
                      </Link>
                    ) : (
                      <Button size="sm" variant="outline" className="bg-white" disabled>
                        Next
                        <ChevronRight className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    )}
                  </div>
                </nav>
              ) : null}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
