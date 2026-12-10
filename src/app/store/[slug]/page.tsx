import { notFound } from "next/navigation";
import { StorefrontBrowser } from "@/components/storefront/storefront-browser";
import { StorefrontLayout } from "@/components/storefront/storefront-layout";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import { StorefrontService } from "@/services/storefront.service";

export default async function StorefrontHomePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const supabase = await createServerSupabaseClient();
  const store = await StorefrontService.resolveStore(supabase, slug);
  if (!store) notFound();

  const [collections, products] = await Promise.all([
    StorefrontService.listCollections(supabase, store.id),
    StorefrontService.listProducts(supabase, store.id),
  ]);

  return (
    <StorefrontLayout store={store} collections={collections}>
      <section className="border-b border-border/70 bg-white/60">
        <div className="editorial-panel relative mx-auto grid min-h-[390px] max-w-7xl items-end gap-8 overflow-hidden px-5 py-12 sm:min-h-[490px] sm:px-8 sm:py-16 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-20">
          <div className="relative z-10 max-w-2xl">
            <p className="eyebrow">{store.name} · Official store</p>
            <h1 className="mt-5 max-w-xl font-editorial text-5xl leading-[1.02] sm:text-6xl lg:text-7xl">A closer look at the pieces.</h1>
            <p className="mt-6 max-w-lg text-sm leading-7 text-muted-foreground sm:text-base">Explore products published by {store.name}. Availability and details reflect the store’s current catalog.</p>
            <a href="#catalog" className="mt-8 inline-flex min-h-12 items-center border border-primary bg-primary px-6 text-xs font-semibold uppercase tracking-[0.16em] text-primary-foreground transition hover:bg-primary/90">Explore the catalog</a>
          </div>
          <div className="relative hidden min-h-[310px] items-center justify-center lg:flex" aria-hidden="true">
            <div className="absolute h-[20rem] w-[20rem] rounded-full border border-primary/15" />
            <div className="absolute h-[15rem] w-[15rem] rounded-full border border-primary/20" />
            <div className="relative flex h-[11rem] w-[11rem] items-center justify-center rounded-full border border-primary/25 bg-white/35 text-center">
              <span className="max-w-[8rem] font-editorial text-2xl leading-tight text-primary">{store.name}</span>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
        {collections.length ? (
          <nav className="mb-12 flex gap-2 overflow-x-auto pb-2" aria-label="Browse collections">
            {collections.map((collection) => (
              <a key={collection.id} href={`/store/${store.slug}/collections/${collection.slug}`} className="shrink-0 border border-border bg-white px-4 py-2.5 text-xs uppercase tracking-[0.11em] text-foreground/80 transition hover:border-primary/40 hover:text-primary">{collection.name}</a>
            ))}
          </nav>
        ) : null}
        <StorefrontBrowser store={store} products={products} collections={collections} />
      </div>
    </StorefrontLayout>
  );
}
