import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ClipboardList,
  ExternalLink,
  Layers,
  Package,
  ShieldCheck,
  Store,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { LOW_STOCK_THRESHOLD, type VendorDashboardOverview } from "@/domain/dashboard/overview";
import type { Tenant, TenantRole } from "@/domain/tenant/types";

interface VendorOverviewProps {
  tenant: Tenant;
  role: TenantRole;
  overview: VendorDashboardOverview;
}

function formatCurrency(amount: number, currency: string): string {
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

function formatStatusLabel(status: string): string {
  return status.replaceAll("_", " ");
}

function tenantStatusDescription(status: Tenant["status"]): string {
  if (status === "active") {
    return "Your storefront is active and visible to customers.";
  }
  if (status === "archived") {
    return "This workspace is archived; its public storefront is hidden.";
  }
  return "This workspace is suspended; its public storefront is offline.";
}

function SectionUnavailableNotice({ title, message }: { title: string; message: string }) {
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-xl border border-border bg-secondary/45 px-4 py-4 text-sm"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
      <div>
        <p className="font-medium text-foreground">{title}</p>
        <p className="mt-1 text-xs leading-5 text-muted-foreground">{message}</p>
      </div>
    </div>
  );
}

/**
 * Renders the SHAHCART Vendor Dashboard Overview from verified, tenant-scoped
 * catalog, inventory, order, and store-management data.
 */
export function VendorOverview({ tenant, role, overview }: VendorOverviewProps) {
  const { catalog, orders, team } = overview;
  const canReadOrders = orders.status !== "forbidden";
  const isStoreActive = tenant.status === "active";

  const productMetrics = catalog.status === "ready" ? catalog.data.products : null;
  const collectionCount = catalog.status === "ready" ? catalog.data.totalCollections : null;
  const activeCollections = catalog.status === "ready" ? catalog.data.activeCollections : null;
  const orderMetrics = orders.status === "ready" ? orders.data : null;
  const memberCount = team.status === "ready" ? team.data.memberCount : null;

  const inventoryAlertItems = productMetrics
    ? [...productMetrics.outOfStockItems, ...productMetrics.lowStockItems]
    : [];
  const visibleInventoryAlerts = inventoryAlertItems.slice(0, 6);

  return (
    <div className="space-y-7 sm:space-y-9">
      {/* Header & Store Controls */}
      <header className="flex flex-col gap-5 border-b border-border pb-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="eyebrow">Vendor overview</p>
            <span className="text-muted-foreground" aria-hidden="true">
              ·
            </span>
            <Badge
              variant={isStoreActive ? "default" : "outline"}
              className="capitalize"
            >
              {tenant.status} store
            </Badge>
            <Badge variant="secondary" className="capitalize">
              {role}
            </Badge>
          </div>
          <h1 className="mt-3 truncate text-4xl leading-tight sm:text-5xl">{tenant.name}</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            {tenantStatusDescription(tenant.status)} Catalog health, stock thresholds, and order
            activity below reflect live workspace records.
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {isStoreActive ? (
            <Link
              href={`/store/${tenant.slug}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Button variant="outline" className="bg-white">
                Preview storefront
                <ExternalLink className="h-4 w-4" aria-hidden="true" />
              </Button>
            </Link>
          ) : (
            <Button variant="outline" className="bg-white" disabled title="Only active stores can be previewed publicly">
              Storefront offline
            </Button>
          )}
          <Link href={`/dashboard/${tenant.slug}/products`}>
            <Button>
              Manage products
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </header>

      {/* 1. Product Statistics */}
      <section aria-labelledby="product-stats-heading" className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow">Catalog summary</p>
            <h2 id="product-stats-heading" className="mt-1 text-2xl sm:text-3xl">
              Product statistics
            </h2>
          </div>
          <Link
            href={`/dashboard/${tenant.slug}/products`}
            className="text-xs font-semibold uppercase tracking-[0.14em] text-primary underline-offset-4 hover:underline"
          >
            Open catalog
          </Link>
        </div>

        {productMetrics ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="min-w-0">
              <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                <div>
                  <CardDescription>Total products</CardDescription>
                  <CardTitle className="mt-2 font-editorial text-4xl tabular-nums">
                    {productMetrics.total}
                  </CardTitle>
                </div>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent text-primary">
                  <Package className="h-[18px] w-[18px]" aria-hidden="true" />
                </span>
              </CardHeader>
              <CardContent className="border-t border-border/70 pt-3 text-xs text-muted-foreground">
                Across {collectionCount ?? 0}{" "}
                {collectionCount === 1 ? "collection" : "collections"}
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                <div>
                  <CardDescription>Active products</CardDescription>
                  <CardTitle className="mt-2 font-editorial text-4xl tabular-nums text-primary">
                    {productMetrics.active}
                  </CardTitle>
                </div>
                <Badge variant="default" className="capitalize">
                  Live
                </Badge>
              </CardHeader>
              <CardContent className="border-t border-border/70 pt-3 text-xs text-muted-foreground">
                Eligible for public storefront display
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                <div>
                  <CardDescription>Draft products</CardDescription>
                  <CardTitle className="mt-2 font-editorial text-4xl tabular-nums">
                    {productMetrics.draft}
                  </CardTitle>
                </div>
                <Badge variant="secondary">Private</Badge>
              </CardHeader>
              <CardContent className="border-t border-border/70 pt-3 text-xs text-muted-foreground">
                Visible only to workspace members
              </CardContent>
            </Card>

            <Card className="min-w-0">
              <CardHeader className="flex flex-row items-start justify-between space-y-0 pb-2">
                <div>
                  <CardDescription>Archived products</CardDescription>
                  <CardTitle className="mt-2 font-editorial text-4xl tabular-nums">
                    {productMetrics.archived}
                  </CardTitle>
                </div>
                <Badge variant="outline">Archived</Badge>
              </CardHeader>
              <CardContent className="border-t border-border/70 pt-3 text-xs text-muted-foreground">
                Hidden from storefront and stock alerts
              </CardContent>
            </Card>
          </div>
        ) : (
          <Card>
            <CardContent className="pt-6">
              <SectionUnavailableNotice
                title="Product statistics unavailable"
                message={
                  catalog.status === "unavailable"
                    ? catalog.message
                    : "Catalog metrics cannot be displayed."
                }
              />
            </CardContent>
          </Card>
        )}
      </section>

      {/* 2. Inventory Monitoring & Order Analytics */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Inventory Monitoring */}
        <Card className="flex min-w-0 flex-col">
          <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border/70">
            <div>
              <p className="eyebrow">Inventory monitoring</p>
              <CardTitle className="mt-1 font-editorial text-2xl">Stock attention</CardTitle>
              <CardDescription className="mt-1">
                Non-archived products at 0 units or at most {LOW_STOCK_THRESHOLD} units remaining.
              </CardDescription>
            </div>
            <Link href={`/dashboard/${tenant.slug}/products`} className="shrink-0">
              <Button size="sm" variant="outline" className="bg-white">
                Products
              </Button>
            </Link>
          </CardHeader>

          <CardContent className="flex-1 space-y-5 pt-5">
            {productMetrics ? (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-border bg-secondary/40 p-4">
                    <p className="text-xs font-medium text-muted-foreground">Out of stock</p>
                    <p
                      className={`mt-1.5 font-editorial text-3xl tabular-nums ${
                        productMetrics.outOfStockCount > 0 ? "text-destructive" : "text-foreground"
                      }`}
                    >
                      {productMetrics.outOfStockCount}
                    </p>
                    <p className="mt-1 text-[0.7rem] text-muted-foreground">0 units available</p>
                  </div>
                  <div className="rounded-xl border border-border bg-secondary/40 p-4">
                    <p className="text-xs font-medium text-muted-foreground">Low stock</p>
                    <p
                      className={`mt-1.5 font-editorial text-3xl tabular-nums ${
                        productMetrics.lowStockCount > 0 ? "text-primary" : "text-foreground"
                      }`}
                    >
                      {productMetrics.lowStockCount}
                    </p>
                    <p className="mt-1 text-[0.7rem] text-muted-foreground">
                      1–{LOW_STOCK_THRESHOLD} units left
                    </p>
                  </div>
                </div>

                {productMetrics.total === 0 ? (
                  <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
                    <Package className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
                    <p className="mt-3 text-sm font-medium text-foreground">No products in catalog</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Add your first garment or accessory to track stock levels here.
                    </p>
                    <Link href={`/dashboard/${tenant.slug}/products#new-product`}>
                      <Button size="sm" className="mt-4">
                        Add product
                      </Button>
                    </Link>
                  </div>
                ) : visibleInventoryAlerts.length === 0 ? (
                  <div className="flex items-start gap-3 rounded-xl border border-border bg-accent/55 px-4 py-5">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                    <div>
                      <p className="text-sm font-medium text-foreground">All active and draft items stocked</p>
                      <p className="mt-1 text-xs leading-5 text-muted-foreground">
                        No non-archived products are out of stock or at or below{" "}
                        {LOW_STOCK_THRESHOLD} units.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <ul className="divide-y divide-border rounded-xl border border-border bg-white">
                      {visibleInventoryAlerts.map((item) => {
                        const isOut = item.inventory_quantity === 0;
                        return (
                          <li key={item.id}>
                            <Link
                              href={`/dashboard/${tenant.slug}/products/${item.id}`}
                              className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-secondary/40"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-medium text-foreground">{item.name}</p>
                                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                  SKU {item.sku} · <span className="capitalize">{item.status}</span>
                                </p>
                              </div>
                              <Badge
                                variant={isOut ? "destructive" : "secondary"}
                                className="shrink-0 tabular-nums"
                              >
                                {isOut ? "Out of stock" : `${item.inventory_quantity} left`}
                              </Badge>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                    {inventoryAlertItems.length > visibleInventoryAlerts.length ? (
                      <p className="text-xs text-muted-foreground">
                        Showing {visibleInventoryAlerts.length} of {inventoryAlertItems.length}{" "}
                        flagged items.{" "}
                        <Link
                          href={`/dashboard/${tenant.slug}/products`}
                          className="font-medium text-primary underline-offset-4 hover:underline"
                        >
                          View all products
                        </Link>
                      </p>
                    ) : null}
                  </div>
                )}
              </>
            ) : (
              <SectionUnavailableNotice
                title="Inventory status unavailable"
                message={
                  catalog.status === "unavailable"
                    ? catalog.message
                    : "Inventory alerts cannot be displayed."
                }
              />
            )}
          </CardContent>
        </Card>

        {/* Order Analytics & Recent Orders */}
        <Card className="flex min-w-0 flex-col">
          <CardHeader className="flex flex-row items-start justify-between gap-4 border-b border-border/70">
            <div>
              <p className="eyebrow">Order analytics</p>
              <CardTitle className="mt-1 font-editorial text-2xl">Orders &amp; fulfilment</CardTitle>
              <CardDescription className="mt-1">
                Counts across all recorded customer order requests for this store.
              </CardDescription>
            </div>
            {canReadOrders ? (
              <Link href={`/dashboard/${tenant.slug}/orders`} className="shrink-0">
                <Button size="sm" variant="outline" className="bg-white">
                  All orders
                </Button>
              </Link>
            ) : null}
          </CardHeader>

          <CardContent className="flex-1 space-y-5 pt-5">
            {orders.status === "ready" ? (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-border bg-secondary/40 p-3.5">
                    <p className="text-xs text-muted-foreground">Total</p>
                    <p className="mt-1 font-editorial text-2xl tabular-nums text-foreground">
                      {orders.data.total}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-secondary/40 p-3.5">
                    <p className="text-xs text-muted-foreground">Pending</p>
                    <p className="mt-1 font-editorial text-2xl tabular-nums text-foreground">
                      {orders.data.pending}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-secondary/40 p-3.5">
                    <p className="text-xs text-muted-foreground">Processing</p>
                    <p className="mt-1 font-editorial text-2xl tabular-nums text-primary">
                      {orders.data.processing}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border bg-secondary/40 p-3.5">
                    <p className="text-xs text-muted-foreground">Completed</p>
                    <p className="mt-1 font-editorial text-2xl tabular-nums text-foreground">
                      {orders.data.completed}
                    </p>
                  </div>
                </div>

                {orders.data.cancelled > 0 ? (
                  <p className="text-xs text-muted-foreground">
                    Note: {orders.data.cancelled} cancelled{" "}
                    {orders.data.cancelled === 1 ? "order is" : "orders are"} included in total
                    orders above.
                  </p>
                ) : null}

                {orders.data.recentOrders.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-border px-4 py-8 text-center">
                    <ClipboardList className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
                    <p className="mt-3 text-sm font-medium text-foreground">No orders yet</p>
                    <p className="mt-1 text-xs leading-5 text-muted-foreground">
                      Recent customer orders will appear here once submitted through your storefront
                      checkout.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="eyebrow">Recent orders</p>
                    <ul className="divide-y divide-border rounded-xl border border-border bg-white">
                      {orders.data.recentOrders.map((order) => (
                        <li key={order.id}>
                          <Link
                            href={`/dashboard/${tenant.slug}/orders/${order.id}`}
                            className="flex flex-wrap items-center justify-between gap-2.5 px-4 py-3 text-sm transition-colors hover:bg-secondary/40 sm:flex-nowrap"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium text-foreground">
                                {order.order_number} · {order.customer_name}
                              </p>
                              <p className="mt-0.5 truncate text-xs text-muted-foreground">
                                {formatDate(order.created_at)}
                              </p>
                            </div>
                            <div className="flex shrink-0 items-center gap-2.5">
                              <Badge
                                variant={order.status === "cancelled" ? "outline" : "secondary"}
                                className="capitalize"
                              >
                                {formatStatusLabel(order.status)}
                              </Badge>
                              <span className="font-medium tabular-nums text-foreground">
                                {formatCurrency(order.total_amount, order.currency)}
                              </span>
                            </div>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </>
            ) : (
              <SectionUnavailableNotice
                title={orders.status === "forbidden" ? "Order analytics restricted" : "Order analytics unavailable"}
                message={orders.message}
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* 3. Store Management & Quick Navigation */}
      <section aria-labelledby="store-management-heading">
        <Card className="editorial-panel">
          <CardHeader className="border-b border-border/70 pb-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="eyebrow">Store management</p>
                <CardTitle id="store-management-heading" className="mt-1 font-editorial text-2xl">
                  Workspace configuration &amp; shortcuts
                </CardTitle>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant={isStoreActive ? "default" : "outline"} className="capitalize">
                  Status: {tenant.status}
                </Badge>
                <Badge variant="outline" className="bg-white/80 uppercase">
                  {tenant.currency}
                </Badge>
                <Badge variant="outline" className="bg-white/80 capitalize">
                  {tenant.plan_tier} plan
                </Badge>
              </div>
            </div>
          </CardHeader>

          <CardContent className="grid grid-cols-1 gap-4 pt-5 sm:grid-cols-2 xl:grid-cols-4">
            <Link
              href={`/dashboard/${tenant.slug}/products`}
              className="group flex flex-col justify-between rounded-xl border border-border bg-white/90 p-4 transition hover:border-primary/40 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-primary">
                  <Package className="h-4 w-4" aria-hidden="true" />
                </span>
                <ArrowUpRight className="h-4 w-4 text-muted-foreground transition group-hover:text-primary" aria-hidden="true" />
              </div>
              <div className="mt-4">
                <p className="font-medium text-foreground">Products</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {productMetrics ? `${productMetrics.total} total · ${productMetrics.active} active` : "Catalog items & stock"}
                </p>
              </div>
            </Link>

            <Link
              href={`/dashboard/${tenant.slug}/collections`}
              className="group flex flex-col justify-between rounded-xl border border-border bg-white/90 p-4 transition hover:border-primary/40 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-primary">
                  <Layers className="h-4 w-4" aria-hidden="true" />
                </span>
                <ArrowUpRight className="h-4 w-4 text-muted-foreground transition group-hover:text-primary" aria-hidden="true" />
              </div>
              <div className="mt-4">
                <p className="font-medium text-foreground">Collections</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {collectionCount !== null
                    ? `${collectionCount} total · ${activeCollections ?? 0} active`
                    : "Curated edits & groupings"}
                </p>
              </div>
            </Link>

            {canReadOrders ? (
              <Link
                href={`/dashboard/${tenant.slug}/orders`}
                className="group flex flex-col justify-between rounded-xl border border-border bg-white/90 p-4 transition hover:border-primary/40 hover:shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-primary">
                    <ClipboardList className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground transition group-hover:text-primary" aria-hidden="true" />
                </div>
                <div className="mt-4">
                  <p className="font-medium text-foreground">Orders</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {orderMetrics
                      ? `${orderMetrics.total} total · ${orderMetrics.pending} pending`
                      : "Order fulfilment queue"}
                  </p>
                </div>
              </Link>
            ) : (
              <div className="flex flex-col justify-between rounded-xl border border-border bg-white/60 p-4">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <ShieldCheck className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="mt-4">
                  <p className="font-medium text-foreground">Orders</p>
                  <p className="mt-1 text-xs text-muted-foreground">Restricted for your role</p>
                </div>
              </div>
            )}

            <Link
              href={`/dashboard/${tenant.slug}/team`}
              className="group flex flex-col justify-between rounded-xl border border-border bg-white/90 p-4 transition hover:border-primary/40 hover:shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-primary">
                  <Users className="h-4 w-4" aria-hidden="true" />
                </span>
                <ArrowUpRight className="h-4 w-4 text-muted-foreground transition group-hover:text-primary" aria-hidden="true" />
              </div>
              <div className="mt-4">
                <p className="font-medium text-foreground">Team &amp; roles</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {memberCount !== null
                    ? `${memberCount} workspace ${memberCount === 1 ? "member" : "members"}`
                    : "Manage staff access"}
                </p>
              </div>
            </Link>
          </CardContent>

          <CardContent className="border-t border-border/70 pt-4">
            <div className="flex flex-col gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Store className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span>
                  Storefront path: <code className="break-all font-mono text-foreground">/store/{tenant.slug}</code>
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <Link
                  href={`/dashboard/${tenant.slug}/settings`}
                  className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline"
                >
                  Store settings
                </Link>
                <Link
                  href={`/dashboard/${tenant.slug}/branding`}
                  className="font-semibold text-foreground underline-offset-4 hover:text-primary hover:underline"
                >
                  Branding
                </Link>
                {isStoreActive ? (
                  <Link
                    href={`/store/${tenant.slug}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    Open public storefront preview
                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                ) : (
                  <span>Activate store status to enable public storefront access.</span>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
