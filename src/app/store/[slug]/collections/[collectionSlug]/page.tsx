import Link from "next/link";
import { notFound } from "next/navigation";
import { StorefrontBrowser } from "@/components/storefront/storefront-browser";
import { StorefrontLayout } from "@/components/storefront/storefront-layout";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { StorefrontService } from "@/services/storefront.service";

export default async function StorefrontCollectionPage({
  params,
}: {
  params: Promise<{ slug: string; collectionSlug: string }>;
}) {
  const { slug, collectionSlug } = await params;
  const supabase = await createServerSupabaseClient();
  const store = await StorefrontService.resolveStore(supabase, slug);
  if (!store) notFound();

  const [collections, result] = await Promise.all([
    StorefrontService.listCollections(supabase, store.id),
    StorefrontService.getCollectionBySlug(supabase, store.id, collectionSlug),
  ]);
  if (!result) notFound();

  return (
    <StorefrontLayout store={store} collections={collections}>
      <section className="border-b border-border/70 bg-white/60">
        <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16 lg:py-20">
          <p className="eyebrow"><Link href={`/store/${store.slug}`} className="hover:text-primary">{store.name}</Link> / Collection</p>
          <h1 className="mt-4 max-w-3xl font-editorial text-5xl leading-tight sm:text-6xl">{result.collection.name}</h1>
          {result.collection.description ? <p className="mt-5 max-w-2xl text-sm leading-7 text-muted-foreground sm:text-base">{result.collection.description}</p> : null}
        </div>
      </section>
      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
        <StorefrontBrowser store={store} products={result.products} collections={collections} initialCollection={result.collection.slug} />
      </div>
    </StorefrontLayout>
  );
}
