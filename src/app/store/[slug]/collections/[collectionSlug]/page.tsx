import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { StorefrontBrowser } from "@/components/storefront/storefront-browser";
import { StorefrontLayout } from "@/components/storefront/storefront-layout";
import { getPublicEnv } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { StorefrontService } from "@/services/storefront.service";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string; collectionSlug: string }>;
}): Promise<Metadata> {
  const { slug, collectionSlug } = await params;
  const supabase = await createServerSupabaseClient();
  const store = await StorefrontService.resolveStore(supabase, slug);
  if (!store) return { title: "Collection not found" };
  const result = await StorefrontService.getCollectionBySlug(supabase, store.id, collectionSlug);
  if (!result) return { title: store.name };

  const { NEXT_PUBLIC_APP_URL } = getPublicEnv();
  const canonical = `${NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/store/${store.slug}/collections/${result.collection.slug}`;
  return {
    title: `${result.collection.name} | ${store.name}`,
    description: result.collection.description || `${result.collection.name} collection by ${store.name}.`,
    alternates: { canonical },
    icons: store.branding.faviconUrl ? { icon: store.branding.faviconUrl } : undefined,
  };
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function StorefrontCollectionPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; collectionSlug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug, collectionSlug }, rawSearchParams] = await Promise.all([params, searchParams]);
  const supabase = await createServerSupabaseClient();
  const store = await StorefrontService.resolveStore(supabase, slug);
  if (!store) notFound();

  const [collections, result, catalogPage] = await Promise.all([
    StorefrontService.listCollections(supabase, store.id),
    StorefrontService.getCollectionBySlug(supabase, store.id, collectionSlug),
    StorefrontService.browseProducts(supabase, store.id, {
      search: firstParam(rawSearchParams.search),
      collection: collectionSlug,
      availability: firstParam(rawSearchParams.availability),
      minPrice: firstParam(rawSearchParams.minPrice),
      maxPrice: firstParam(rawSearchParams.maxPrice),
      sort: firstParam(rawSearchParams.sort),
      page: firstParam(rawSearchParams.page),
    }),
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
        <StorefrontBrowser
          store={store}
          products={catalogPage.items}
          collections={collections}
          query={catalogPage.query}
          total={catalogPage.total}
          page={catalogPage.page}
          totalPages={catalogPage.totalPages}
          basePath={`/store/${store.slug}/collections/${result.collection.slug}`}
          lockCollection
        />
      </div>
    </StorefrontLayout>
  );
}
