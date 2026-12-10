import Link from "next/link";
import { ArrowRight, Package, Plus } from "lucide-react";
import { ProductForm } from "@/components/catalog/product-form";
import { ProductRowActions } from "@/components/catalog/product-row-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { hasAnyRole } from "@/domain/tenant/rbac";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { CatalogService } from "@/services/catalog.service";

export const dynamic = "force-dynamic";

interface ProductsPageProps { params: Promise<{ slug: string }> }

function money(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(2)}`;
  }
}

export default async function ProductsPage({ params }: ProductsPageProps) {
  const { slug } = await params;
  const { supabase, tenant, role } = await requireTenantContext(slug);
  const [products, collections] = await Promise.all([
    CatalogService.listProducts(supabase, tenant.id),
    CatalogService.listCollections(supabase, tenant.id),
  ]);
  const canManage = hasAnyRole(role, ["owner", "admin", "merchandiser"]);

  return (
    <div className="space-y-7 sm:space-y-9">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="eyebrow">Merchandising</p><h1 className="mt-2 text-4xl leading-tight sm:text-5xl">Products</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">Manage this workspace’s catalog. Draft and archived items remain private to your team.</p></div>
        <div className="flex gap-2"><Link href={`/dashboard/${tenant.slug}/collections`}><Button variant="outline" className="bg-white">Collections</Button></Link>{canManage ? <a href="#new-product"><Button><Plus className="h-4 w-4" aria-hidden="true" />Add product</Button></a> : null}</div>
      </header>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(330px,0.72fr)]">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4"><div><p className="eyebrow">Catalog</p><CardTitle className="mt-2 text-2xl">Workspace products</CardTitle><CardDescription className="mt-2">{products.length} {products.length === 1 ? "product" : "products"} · prices in {tenant.currency}</CardDescription></div><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary"><Package className="h-5 w-5" aria-hidden="true" /></span></CardHeader>
          <CardContent className="pt-0">
            {products.length === 0 ? <div className="rounded-xl border border-dashed border-border px-5 py-12 text-center"><Package className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" /><p className="mt-3 font-medium text-foreground">No products yet</p><p className="mt-1 text-sm text-muted-foreground">Create your first product to start building this tenant’s catalog.</p></div> : <Table><TableHeader><TableRow><TableHead>Product</TableHead><TableHead>SKU</TableHead><TableHead>Price</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader><TableBody>{products.map((product) => <TableRow key={product.id}><TableCell className="min-w-[180px]"><Link href={`/dashboard/${tenant.slug}/products/${product.id}`} className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline">{product.name}<span className="mt-1 block text-xs font-normal text-muted-foreground">{product.slug}</span></Link></TableCell><TableCell className="whitespace-nowrap">{product.sku}</TableCell><TableCell className="whitespace-nowrap">{money(product.price, tenant.currency)}{product.compare_at_price !== null ? <span className="mt-1 block text-xs text-muted-foreground line-through">{money(product.compare_at_price, tenant.currency)}</span> : null}<span className="mt-1 block text-xs text-muted-foreground">Stock: {product.inventory_quantity}</span></TableCell><TableCell><Badge variant={product.status === "active" ? "secondary" : "outline"} className="capitalize">{product.status}</Badge></TableCell><TableCell className="text-right">{canManage ? <ProductRowActions tenantSlug={tenant.slug} product={product} /> : <Link href={`/dashboard/${tenant.slug}/products/${product.id}`}><Button size="sm" variant="outline">View <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Button></Link>}</TableCell></TableRow>)}</TableBody></Table>}
          </CardContent>
        </Card>
        {canManage ? <div id="new-product"><ProductForm tenantSlug={tenant.slug} /></div> : <Card><CardHeader><CardTitle className="text-xl">Catalog access</CardTitle><CardDescription>Your role has read-only product access. An owner, admin, or merchandiser can change catalog records.</CardDescription></CardHeader></Card>}
      </div>
      {collections.length > 0 ? <p className="text-sm text-muted-foreground">This workspace also has {collections.length} {collections.length === 1 ? "collection" : "collections"}. <Link className="font-medium text-primary underline-offset-4 hover:underline" href={`/dashboard/${tenant.slug}/collections`}>Manage collections</Link></p> : null}
    </div>
  );
}
