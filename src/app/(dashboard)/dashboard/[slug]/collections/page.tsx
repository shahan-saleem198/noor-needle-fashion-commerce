import Link from "next/link";
import { ArrowRight, Layers, Plus } from "lucide-react";
import { CollectionForm } from "@/components/catalog/collection-form";
import { CollectionRowActions } from "@/components/catalog/collection-row-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { hasAnyRole } from "@/domain/tenant/rbac";
import { requireTenantContext } from "@/lib/auth/tenant-context";
import { CatalogService } from "@/services/catalog.service";

export const dynamic = "force-dynamic";
interface CollectionsPageProps { params: Promise<{ slug: string }> }

export default async function CollectionsPage({ params }: CollectionsPageProps) {
  const { slug } = await params;
  const { supabase, tenant, role } = await requireTenantContext(slug);
  const collections = await CatalogService.listCollections(supabase, tenant.id);
  const canManage = hasAnyRole(role, ["owner", "admin", "merchandiser"]);

  return (
    <div className="space-y-7 sm:space-y-9">
      <header className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="eyebrow">Merchandising</p><h1 className="mt-2 text-4xl leading-tight sm:text-5xl">Collections</h1><p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">Group products into coordinated edits. Only active collections in active stores can appear publicly.</p></div>
        <div className="flex gap-2"><Link href={`/dashboard/${tenant.slug}/products`}><Button variant="outline" className="bg-white">Products</Button></Link>{canManage ? <a href="#new-collection"><Button><Plus className="h-4 w-4" aria-hidden="true" />Add collection</Button></a> : null}</div>
      </header>
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(310px,0.68fr)]">
        <Card>
          <CardHeader className="flex flex-row items-start justify-between gap-4"><div><p className="eyebrow">Assortment</p><CardTitle className="mt-2 text-2xl">Workspace collections</CardTitle><CardDescription className="mt-2">{collections.length} {collections.length === 1 ? "collection" : "collections"}</CardDescription></div><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent text-primary"><Layers className="h-5 w-5" aria-hidden="true" /></span></CardHeader>
          <CardContent className="pt-0">{collections.length === 0 ? <div className="rounded-xl border border-dashed border-border px-5 py-12 text-center"><Layers className="mx-auto h-6 w-6 text-muted-foreground" aria-hidden="true" /><p className="mt-3 font-medium text-foreground">No collections yet</p><p className="mt-1 text-sm text-muted-foreground">Create a collection to organize products for this workspace.</p></div> : <Table><TableHeader><TableRow><TableHead>Collection</TableHead><TableHead>Status</TableHead><TableHead>Created</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader><TableBody>{collections.map((collection) => <TableRow key={collection.id}><TableCell className="min-w-[180px]"><Link href={`/dashboard/${tenant.slug}/collections/${collection.id}`} className="font-medium text-foreground underline-offset-4 hover:text-primary hover:underline">{collection.name}<span className="mt-1 block text-xs font-normal text-muted-foreground">{collection.slug}</span></Link></TableCell><TableCell><Badge variant={collection.status === "active" ? "secondary" : "outline"} className="capitalize">{collection.status}</Badge></TableCell><TableCell className="whitespace-nowrap text-xs text-muted-foreground">{new Intl.DateTimeFormat("en", { dateStyle: "medium" }).format(new Date(collection.created_at))}</TableCell><TableCell className="text-right">{canManage ? <CollectionRowActions tenantSlug={tenant.slug} collection={collection} /> : <Link href={`/dashboard/${tenant.slug}/collections/${collection.id}`}><Button size="sm" variant="outline">View <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Button></Link>}</TableCell></TableRow>)}</TableBody></Table>}</CardContent>
        </Card>
        {canManage ? <div id="new-collection"><CollectionForm tenantSlug={tenant.slug} /></div> : <Card><CardHeader><CardTitle className="text-xl">Collection access</CardTitle><CardDescription>Your role has read-only collection access. An owner, admin, or merchandiser can make changes.</CardDescription></CardHeader></Card>}
      </div>
    </div>
  );
}
