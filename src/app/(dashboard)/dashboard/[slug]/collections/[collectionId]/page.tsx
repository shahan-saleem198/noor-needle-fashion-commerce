import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CollectionForm } from "@/components/catalog/collection-form";
import { CollectionProductsEditor } from "@/components/catalog/collection-products-editor";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { hasAnyRole } from "@/domain/tenant/rbac";
import { AppError } from "@/domain/common/errors";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { CatalogService } from "@/services/catalog.service";

export const dynamic = "force-dynamic";
interface CollectionDetailPageProps { params: Promise<{ slug: string; collectionId: string }> }

export default async function CollectionDetailPage({ params }: CollectionDetailPageProps) {
  const { slug, collectionId } = await params;
  const { supabase, tenant, role } = await requireTenantContext(slug);
  let collection;
  try {
    collection = await CatalogService.getCollection(supabase, tenant.id, collectionId);
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    throw error;
  }
  const [products, selectedProductIds] = await Promise.all([
    CatalogService.listProducts(supabase, tenant.id),
    CatalogService.listCollectionProductIds(supabase, tenant.id, collection.id),
  ]);
  const canManage = hasAnyRole(role, ["owner", "admin", "merchandiser"]);

  return <div className="space-y-6"><header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between"><div><Link href={`/dashboard/${tenant.slug}/collections`} className="mb-5 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" aria-hidden="true" />Back to collections</Link><p className="eyebrow">Collection record</p><h1 className="mt-2 text-4xl leading-tight sm:text-5xl">{collection.name}</h1><p className="mt-3 text-sm text-muted-foreground">/{collection.slug}</p></div><Badge variant={collection.status === "active" ? "secondary" : "outline"} className="w-fit capitalize">{collection.status}</Badge></header>
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">{canManage ? <CollectionForm tenantSlug={tenant.slug} collection={collection} /> : <Card><CardHeader><CardTitle className="text-xl">Collection details</CardTitle><CardDescription>This collection is read-only for your workspace role.</CardDescription></CardHeader><CardContent className="text-sm leading-6">{collection.description || "No description provided."}</CardContent></Card>}<CollectionProductsEditor tenantSlug={tenant.slug} collectionId={collection.id} products={products} selectedProductIds={selectedProductIds} canManage={canManage} /></div>
  </div>;
}
