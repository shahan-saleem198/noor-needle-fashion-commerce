import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ProductForm } from "@/components/catalog/product-form";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { hasAnyRole } from "@/domain/tenant/rbac";
import { AppError } from "@/domain/common/errors";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { CatalogService } from "@/services/catalog.service";

export const dynamic = "force-dynamic";
interface ProductDetailPageProps { params: Promise<{ slug: string; productId: string }> }

export default async function ProductDetailPage({ params }: ProductDetailPageProps) {
  const { slug, productId } = await params;
  const { supabase, tenant, role } = await requireTenantContext(slug);
  let product;
  try {
    product = await CatalogService.getProduct(supabase, tenant.id, productId);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
  const canManage = hasAnyRole(role, ["owner", "admin", "merchandiser"]);

  return <div className="space-y-6"><header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between"><div><Link href={`/dashboard/${tenant.slug}/products`} className="mb-5 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back to products</Link><p className="eyebrow">Product record</p><h1 className="mt-2 text-4xl leading-tight sm:text-5xl">{product.name}</h1><p className="mt-3 text-sm text-muted-foreground">{product.sku} · {tenant.currency}</p></div><Badge variant={product.status === "active" ? "secondary" : "outline"} className="w-fit capitalize">{product.status}</Badge></header>
    {canManage ? <ProductForm tenantSlug={tenant.slug} product={product} /> : <Card><CardHeader><CardTitle className="text-xl">Product details</CardTitle><CardDescription>This record is read-only for your workspace role.</CardDescription></CardHeader><CardContent className="space-y-2 text-sm"><p><strong>Price:</strong> {new Intl.NumberFormat("en", { style: "currency", currency: tenant.currency }).format(product.price)}</p><p><strong>Inventory:</strong> {product.inventory_quantity}</p><p><strong>Description:</strong> {product.description || "No description provided."}</p></CardContent></Card>}</div>;
}
