"use client";

import { useMemo, useState } from "react";
import type { PublicStore, PublicStoreCollection, PublicStoreProduct } from "@/domain/storefront/types";
import { ProductCard } from "@/components/storefront/product-card";

export function StorefrontBrowser({
  store,
  products,
  collections,
  initialCollection,
}: {
  store: PublicStore;
  products: PublicStoreProduct[];
  collections: PublicStoreCollection[];
  initialCollection?: string;
}) {
  const [search, setSearch] = useState("");
  const [selectedCollection, setSelectedCollection] = useState(initialCollection ?? "all");
  const filteredProducts = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((product) => {
      const matchesTerm = !term || [product.name, product.description, product.sku, ...product.collections.map((item) => item.name)]
        .some((value) => value.toLowerCase().includes(term));
      const matchesCollection = selectedCollection === "all" || product.collections.some((item) => item.slug === selectedCollection);
      return matchesTerm && matchesCollection;
    });
  }, [products, search, selectedCollection]);

  return (
    <section id="catalog" className="scroll-mt-24">
      <div className="mb-7 flex flex-col gap-4 border-b border-border/70 pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow">The collection</p>
          <h2 className="mt-2 font-editorial text-3xl sm:text-4xl">Pieces to discover</h2>
          <p className="mt-2 text-sm text-muted-foreground">{filteredProducts.length} {filteredProducts.length === 1 ? "piece" : "pieces"}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-[minmax(15rem,1fr)_minmax(11rem,auto)] lg:w-[min(100%,32rem)]">
          <label className="sr-only" htmlFor="storefront-search">Search products</label>
          <input
            id="storefront-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search pieces, details or SKU"
            className="min-h-11 rounded-none border border-input bg-white px-4 text-sm outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/20"
          />
          <label className="sr-only" htmlFor="storefront-collection">Filter by collection</label>
          <select
            id="storefront-collection"
            value={selectedCollection}
            onChange={(event) => setSelectedCollection(event.target.value)}
            className="min-h-11 rounded-none border border-input bg-white px-4 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/20"
          >
            <option value="all">All collections</option>
            {collections.map((collection) => <option key={collection.id} value={collection.slug}>{collection.name}</option>)}
          </select>
        </div>
      </div>

      {products.length === 0 ? (
        <div className="border border-dashed border-border bg-white/50 px-6 py-16 text-center">
          <p className="eyebrow">Nothing published yet</p>
          <h3 className="mt-3 font-editorial text-2xl">This collection is being prepared.</h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">Published products will appear here when the store adds them.</p>
        </div>
      ) : filteredProducts.length === 0 ? (
        <div className="border border-dashed border-border bg-white/50 px-6 py-14 text-center">
          <p className="font-editorial text-2xl">No matching pieces</p>
          <p className="mt-2 text-sm text-muted-foreground">Try a different search or collection.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-6 sm:gap-y-12 lg:grid-cols-3 xl:grid-cols-4">
          {filteredProducts.map((product) => <ProductCard key={product.id} store={store} product={product} />)}
        </div>
      )}
    </section>
  );
}
