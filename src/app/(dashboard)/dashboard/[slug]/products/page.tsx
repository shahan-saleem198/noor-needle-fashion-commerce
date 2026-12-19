import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Package, Plus } from "lucide-react";
import { ProductForm } from "@/components/catalog/product-form";
import { ProductImportPanel } from "@/components/catalog/product-import-panel";
import { ProductRowActions } from "@/components/catalog/product-row-actions";
import { ProductsFilterBar } from "@/components/catalog/products-filter-bar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { productQuerySchema } from "@/domain/catalog/schemas";
import type { ProductListQuery } from "@/domain/catalog/types";
import { LOW_STOCK_THRESHOLD } from "@/domain/dashboard/overview";
import { hasAnyRole } from "@/domain/tenant/rbac";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { CatalogService } from "@/services/catalog.service";

export const dynamic = "force-dynamic";

interface ProductsPageProps {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

function money(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function buildProductsPageHref(slug: string, query: ProductListQuery, page: number): string {
  const params = new URLSearchParams();
  if (query.search) params.set("search", query.search);
  if (query.status !== "all") params.set("status", query.status);
  if (query.stock !== "all") params.set("stock", query.stock);
  if (query.collectionId !== "all") params.set("collectionId", query.collectionId);
  if (query.sort !== "newest") params.set("sort", query.sort);
  if (page > 1) params.set("page", String(page));
  const qs = params.toString();
  return qs ? `/dashboard/${slug}/products?${qs}` : `/dashboard/${slug}/products`;
}

function stockBadgeFor(quantity: number) {
  if (quantity === 0) return { label: "Out of stock", variant: "destructive" as const };
  if (quantity <= LOW_STOCK_THRESHOLD) return { label: `${quantity} low`, variant: "secondary" as const };
  return { label: `${quantity} in stock`, variant: "outline" as const };
}

export default async function ProductsPage({ params, searchParams }: ProductsPageProps) {
  const [{ slug }, rawSearchParams] = await Promise.all([params, searchParams]);
  const parsedQueryResult = productQuerySchema.safeParse({
    search: firstParam(rawSearchParams.search),
    status: firstParam(rawSearchParams.status),
    stock: firstParam(rawSearchParams.stock),
    collectionId: firstParam(rawSearchParams.collectionId),
    sort: firstParam(rawSearchParams.sort),
    page: firstParam(rawSearchParams.page),
  });
  const query: ProductListQuery = parsedQueryResult.success
    ? parsedQueryResult.data
    : productQuerySchema.parse({});

  const { supabase, tenant, role } = await requireTenantContext(slug);
  const [paginated, collections] = await Promise.all([
    CatalogService.listProductsFiltered(supabase, tenant.id, query),
    CatalogService.listCollections(supabase, tenant.id),
  ]);
  const canManage = hasAnyRole(role, ["owner", "admin", "merchandiser"]);

  const hasFilters =
    Boolean(query.search) ||
    query.status !== "all" ||
    query.stock !== "all" ||
    query.collectionId !== "all";

  return (
    <div className="space-y-7 sm:space-y-9">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link
            href={`/dashboard/${tenant.slug}`}
            className="mb-3 inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            Vendor overview
          </Link>
          <p className="eyebrow">Merchandising</p>
          <h1 className="mt-2 text-4xl leading-tight sm:text-5xl">Products</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Manage this workspace’s catalog. Draft and archived items remain private to your team.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/dashboard/${tenant.slug}/collections`}>
            <Button variant="outline" className="bg-white">
              Collections ({collections.length})
            </Button>
          </Link>
          {canManage ? (
            <a href="#new-product">
              <Button>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add product
              </Button>
            </a>
          ) : null}
        </div>
      </header>

      {canManage ? <ProductImportPanel /> : null}

      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(340px,0.72fr)]">
        <Card className="min-w-0">
          <CardHeader className="flex flex-row items-start justify-between gap-4">
            <div>
              <p className="eyebrow">Catalog</p>
              <CardTitle className="mt-2 text-2xl">Workspace products</CardTitle>
              <CardDescription className="mt-2">
                {paginated.total} {paginated.total === 1 ? "matching product" : "matching products"} ·
                prices in {tenant.currency}
              </CardDescription>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary">
              <Package className="h-5 w-5" aria-hidden="true" />
            </span>
          </CardHeader>

          <CardContent className="space-y-4 pt-0">
            <ProductsFilterBar tenantSlug={tenant.slug} query={query} collections={collections} />

            {paginated.items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border px-5 py-12 text-center">
                <Package className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" />
                <p className="mt-3 font-medium text-foreground">
                  {hasFilters ? "No products match your filters" : "No products yet"}
                </p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {hasFilters
                    ? "Adjust your search term, status, stock, or collection filters."
                    : "Create your first product to start building this tenant’s catalog."}
                </p>
                {hasFilters ? (
                  <Link href={`/dashboard/${tenant.slug}/products`}>
                    <Button variant="outline" size="sm" className="mt-4 bg-white">
                      Clear all filters
                    </Button>
                  </Link>
                ) : null}
              </div>
            ) : (
              <>
                {/* Mobile Cards */}
                <ul className="space-y-3 md:hidden">
                  {paginated.items.map((product) => {
                    const stockBadge = stockBadgeFor(product.inventory_quantity);
                    return (
                      <li key={product.id} className="rounded-xl border border-border bg-white p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <Link
                              href={`/dashboard/${tenant.slug}/products/${product.id}`}
                              className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                            >
                              {product.name}
                            </Link>
                            <p className="mt-1 text-xs text-muted-foreground">SKU {product.sku}</p>
                          </div>
                          <Badge
                            variant={product.status === "active" ? "secondary" : "outline"}
                            className="shrink-0 capitalize"
                          >
                            {product.status}
                          </Badge>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-sm">
                          <div>
                            <span className="font-medium tabular-nums">
                              {money(product.price, tenant.currency)}
                            </span>
                            {product.compare_at_price !== null ? (
                              <span className="ml-2 text-xs text-muted-foreground line-through">
                                {money(product.compare_at_price, tenant.currency)}
                              </span>
                            ) : null}
                          </div>
                          <Badge variant={stockBadge.variant} className="tabular-nums">
                            {stockBadge.label}
                          </Badge>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3">
                          <Link href={`/dashboard/${tenant.slug}/products/${product.id}`}>
                            <Button size="sm" variant="outline" className="bg-white">
                              {canManage ? "Edit" : "View"}
                              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </Link>
                          {canManage ? <ProductRowActions tenantSlug={tenant.slug} product={product} /> : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {/* Desktop Table */}
                <div className="hidden overflow-x-auto md:block">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Product</TableHead>
                        <TableHead>SKU</TableHead>
                        <TableHead>Price &amp; Stock</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {paginated.items.map((product) => {
                        const stockBadge = stockBadgeFor(product.inventory_quantity);
                        return (
                          <TableRow key={product.id}>
                            <TableCell className="min-w-[180px]">
                              <Link
                                href={`/dashboard/${tenant.slug}/products/${product.id}`}
                                className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                              >
                                {product.name}
                                <span className="mt-1 block text-xs font-normal text-muted-foreground">
                                  {product.slug}
                                </span>
                              </Link>
                            </TableCell>
                            <TableCell className="whitespace-nowrap">{product.sku}</TableCell>
                            <TableCell className="whitespace-nowrap">
                              <span className="tabular-nums">{money(product.price, tenant.currency)}</span>
                              {product.compare_at_price !== null ? (
                                <span className="mt-1 block text-xs text-muted-foreground line-through">
                                  {money(product.compare_at_price, tenant.currency)}
                                </span>
                              ) : null}
                              <div className="mt-1">
                                <Badge variant={stockBadge.variant} className="tabular-nums">
                                  {stockBadge.label}
                                </Badge>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={product.status === "active" ? "secondary" : "outline"}
                                className="capitalize"
                              >
                                {product.status}
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              {canManage ? (
                                <ProductRowActions tenantSlug={tenant.slug} product={product} />
                              ) : (
                                <Link href={`/dashboard/${tenant.slug}/products/${product.id}`}>
                                  <Button size="sm" variant="outline">
                                    View <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                                  </Button>
                                </Link>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>

                {/* Pagination */}
                {paginated.totalPages > 1 ? (
                  <nav
                    aria-label="Products pagination"
                    className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground"
                  >
                    <span>
                      Page {paginated.page} of {paginated.totalPages} ({paginated.total} total)
                    </span>
                    <div className="flex gap-2">
                      {paginated.page > 1 ? (
                        <Link href={buildProductsPageHref(tenant.slug, query, paginated.page - 1)}>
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
                        <Link href={buildProductsPageHref(tenant.slug, query, paginated.page + 1)}>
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

        {canManage ? (
          <div id="new-product" className="min-w-0">
            <ProductForm tenantSlug={tenant.slug} collections={collections} />
          </div>
        ) : (
          <Card className="min-w-0">
            <CardHeader>
              <CardTitle className="text-xl">Catalog access</CardTitle>
              <CardDescription>
                Your role has read-only product access. An owner, admin, or merchandiser can change
                catalog records.
              </CardDescription>
            </CardHeader>
          </Card>
        )}
      </div>
    </div>
  );
}
