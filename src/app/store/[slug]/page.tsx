import type { Metadata } from "next";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, ShoppingBag } from "lucide-react";
import { notFound } from "next/navigation";
import { StorefrontBrowser } from "@/components/storefront/storefront-browser";
import { StorefrontLayout } from "@/components/storefront/storefront-layout";
import { ProductPhoto } from "@/components/storefront/product-card";
import { getPublicEnv } from "@/lib/env";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { StorefrontService } from "@/services/storefront.service";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createServerSupabaseClient();
  const store = await StorefrontService.resolveStore(supabase, slug);
  if (!store) return { title: "Store not found" };

  const { NEXT_PUBLIC_APP_URL } = getPublicEnv();
  const canonical = `${NEXT_PUBLIC_APP_URL.replace(/\/$/, "")}/store/${store.slug}`;
  return {
    title: `${store.name} | Official Online Store`,
    description: `${store.branding.tagline || "Official storefront"} — Browse curated pieces from ${store.name}.`,
    alternates: { canonical },
    icons: store.branding.faviconUrl ? { icon: store.branding.faviconUrl } : undefined,
  };
}

function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

export default async function StorefrontHomePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ slug }, rawSearchParams] = await Promise.all([params, searchParams]);
  const supabase = await createServerSupabaseClient();
  const store = await StorefrontService.resolveStore(supabase, slug);

  if (!store) notFound();

  const [collections, catalogPage, allActiveProducts] = await Promise.all([
    StorefrontService.listCollections(supabase, store.id),
    StorefrontService.browseProducts(supabase, store.id, {
      search: firstParam(rawSearchParams.search),
      collection: firstParam(rawSearchParams.collection),
      availability: firstParam(rawSearchParams.availability),
      minPrice: firstParam(rawSearchParams.minPrice),
      maxPrice: firstParam(rawSearchParams.maxPrice),
      sort: firstParam(rawSearchParams.sort),
      page: firstParam(rawSearchParams.page),
    }),
    StorefrontService.listProducts(supabase, store.id),
  ]);

  const featuredProduct = allActiveProducts[0];
  const availableProducts = allActiveProducts.filter(
    (product) => product.inventory_quantity > 0,
  ).length;

  const root = `/store/${store.slug}`;

  return (
    <StorefrontLayout store={store} collections={collections}>
      <section className="relative overflow-hidden border-b border-border/70">
        <div className="absolute inset-0 editorial-panel" aria-hidden="true" />
        <div
          className="absolute -right-32 top-10 h-[28rem] w-[28rem] rounded-full border border-primary/10"
          aria-hidden="true"
        />
        <div
          className="absolute -right-16 top-24 h-[22rem] w-[22rem] rounded-full border border-primary/10"
          aria-hidden="true"
        />

        <div className="relative mx-auto grid max-w-7xl items-center gap-12 px-5 py-16 sm:px-8 sm:py-20 lg:grid-cols-[1fr_0.85fr] lg:gap-16 lg:py-24">
          <div className="relative z-10 max-w-2xl">
            <div className="mb-7 inline-flex items-center gap-3 border border-primary/15 bg-white/60 px-4 py-2">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              <span className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-primary">
                {store.name} · Official collection
              </span>
            </div>

            <h1 className="max-w-2xl font-editorial text-5xl leading-[1.02] tracking-tight text-foreground sm:text-6xl lg:text-[5.2rem]">
              Style that feels
              <span className="block italic text-primary">like you.</span>
            </h1>

            <p className="mt-7 max-w-lg text-sm leading-7 text-muted-foreground sm:text-base sm:leading-8">
              Discover considered pieces, explore the latest collections, and
              find something that belongs in your wardrobe.
            </p>

            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <a
                href="#catalog"
                className="inline-flex min-h-13 items-center justify-center gap-3 bg-primary px-7 py-4 text-xs font-semibold uppercase tracking-[0.16em] text-primary-foreground transition hover:bg-primary/90"
              >
                Explore collection
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </a>
              <Link
                href={`${root}/cart`}
                className="inline-flex min-h-13 items-center justify-center gap-3 border border-border bg-white/65 px-7 py-4 text-xs font-semibold uppercase tracking-[0.16em] text-foreground transition hover:border-primary/40 hover:text-primary"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                Your shopping bag
              </Link>
            </div>

            <div className="mt-12 grid max-w-md grid-cols-3 border-t border-primary/15 pt-6">
              <div>
                <p className="font-editorial text-3xl text-foreground">
                  {allActiveProducts.length}
                </p>
                <p className="mt-1 text-[0.58rem] uppercase tracking-[0.13em] text-muted-foreground">
                  Products
                </p>
              </div>
              <div className="border-l border-primary/15 pl-5">
                <p className="font-editorial text-3xl text-foreground">
                  {collections.length}
                </p>
                <p className="mt-1 text-[0.58rem] uppercase tracking-[0.13em] text-muted-foreground">
                  Collections
                </p>
              </div>
              <div className="border-l border-primary/15 pl-5">
                <p className="font-editorial text-3xl text-foreground">
                  {availableProducts}
                </p>
                <p className="mt-1 text-[0.58rem] uppercase tracking-[0.13em] text-muted-foreground">
                  Available
                </p>
              </div>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md lg:max-w-none">
            <div className="absolute -inset-4 border border-primary/10 sm:-inset-6" />

            {store.branding.bannerUrl ? (
              <div className="group relative block overflow-hidden bg-secondary">
                <div className="aspect-[4/5] max-h-[590px]">
                  <ProductPhoto
                    imageUrl={store.branding.bannerUrl}
                    alt={`${store.name} editorial banner`}
                    className="transition duration-700 group-hover:scale-[1.02]"
                  />
                </div>
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent p-6 pt-20 text-white sm:p-8 sm:pt-24">
                  <p className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-white/75">
                    {store.branding.tagline || "Official collection"}
                  </p>
                  <div className="mt-3 flex items-end justify-between gap-4">
                    <h2 className="font-editorial text-3xl sm:text-4xl">{store.name}</h2>
                    {featuredProduct ? (
                      <Link
                        href={`${root}/products/${featuredProduct.slug}`}
                        aria-label={`Explore ${featuredProduct.name}`}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/50 transition hover:bg-white hover:text-foreground"
                      >
                        <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                      </Link>
                    ) : null}
                  </div>
                </div>
              </div>
            ) : featuredProduct ? (
              <Link
                href={`${root}/products/${featuredProduct.slug}`}
                className="group relative block overflow-hidden bg-secondary"
              >
                <div className="aspect-[4/5] max-h-[590px]">
                  <ProductPhoto
                    imageUrl={featuredProduct.images[0]?.image_url}
                    alt={
                      featuredProduct.images[0]?.alt_text ||
                      featuredProduct.name
                    }
                    className="transition duration-700 group-hover:scale-[1.035]"
                  />
                </div>
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent p-6 pt-20 text-white sm:p-8 sm:pt-24">
                  <p className="text-[0.62rem] font-semibold uppercase tracking-[0.2em] text-white/75">
                    Discover the edit
                  </p>
                  <div className="mt-3 flex items-end justify-between gap-4">
                    <div>
                      <h2 className="font-editorial text-3xl sm:text-4xl">
                        {featuredProduct.name}
                      </h2>
                      <p className="mt-2 text-xs text-white/75">
                        Explore this piece
                      </p>
                    </div>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/50 transition group-hover:bg-white group-hover:text-foreground">
                      <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </Link>
            ) : (
              <div className="editorial-panel flex aspect-[4/5] max-h-[590px] flex-col items-center justify-center border border-primary/10 p-8 text-center">
                <span className="font-editorial text-5xl text-primary/80">
                  {store.name}
                </span>
                <span className="mt-5 h-px w-16 bg-primary/30" />
                <p className="mt-5 text-[0.62rem] uppercase tracking-[0.2em] text-muted-foreground">
                  A collection waiting to be discovered
                </p>
              </div>
            )}

            <p className="relative mt-5 text-center text-[0.6rem] uppercase tracking-[0.2em] text-muted-foreground">
              Thoughtfully selected · Made to be yours
            </p>
          </div>
        </div>
      </section>

      {collections.length > 0 ? (
        <section className="border-b border-border/70 bg-white/65">
          <div className="mx-auto max-w-7xl px-5 py-10 sm:px-8">
            <div className="mb-5 flex items-center justify-between gap-4">
              <div>
                <p className="eyebrow">Explore by edit</p>
                <h2 className="mt-2 font-editorial text-2xl sm:text-3xl">
                  The collections
                </h2>
              </div>
              <span className="text-xs text-muted-foreground">
                {collections.length} edits
              </span>
            </div>

            <nav
              className="flex gap-3 overflow-x-auto pb-2"
              aria-label="Browse collections"
            >
              {collections.map((collection, index) => (
                <Link
                  key={collection.id}
                  href={`${root}/collections/${collection.slug}`}
                  className="group flex min-w-[190px] flex-1 items-center justify-between gap-4 border border-border bg-background px-5 py-5 transition hover:border-primary/40 hover:bg-accent/50"
                >
                  <span>
                    <span className="block text-[0.58rem] uppercase tracking-[0.16em] text-muted-foreground">
                      Edit 0{index + 1}
                    </span>
                    <span className="mt-2 block font-editorial text-xl text-foreground group-hover:text-primary">
                      {collection.name}
                    </span>
                  </span>
                  <ArrowUpRight
                    className="h-4 w-4 shrink-0 text-muted-foreground transition group-hover:-translate-y-1 group-hover:translate-x-1 group-hover:text-primary"
                    aria-hidden="true"
                  />
                </Link>
              ))}
            </nav>
          </div>
        </section>
      ) : null}

      <section
        id="catalog"
        className="mx-auto max-w-7xl scroll-mt-24 px-5 py-14 sm:px-8 sm:py-20"
      >
        <div className="mb-9 flex flex-col gap-4 border-b border-border/70 pb-7 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">The latest selection</p>
            <h2 className="mt-3 font-editorial text-4xl leading-tight sm:text-5xl">
              Find your next favourite.
            </h2>
            <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">
              Browse the pieces currently available from {store.name}.
            </p>
          </div>
          <span className="text-xs uppercase tracking-[0.14em] text-muted-foreground">
            {allActiveProducts.length} pieces
          </span>
        </div>

        <StorefrontBrowser
          store={store}
          products={catalogPage.items}
          collections={collections}
          query={catalogPage.query}
          total={catalogPage.total}
          page={catalogPage.page}
          totalPages={catalogPage.totalPages}
          basePath={`/store/${store.slug}`}
        />
      </section>
    </StorefrontLayout>
  );
}
