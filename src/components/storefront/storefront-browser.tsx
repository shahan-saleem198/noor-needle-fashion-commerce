"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { ChevronLeft, ChevronRight, Search, X } from "lucide-react";
import type { StorefrontBrowseQuery } from "@/domain/storefront/schemas";
import type { PublicStore, PublicStoreCollection, PublicStoreProduct } from "@/domain/storefront/types";
import { ProductCard } from "@/components/storefront/product-card";
import { Button } from "@/components/ui/button";

interface StorefrontBrowserProps {
  store: PublicStore;
  products: PublicStoreProduct[];
  collections: PublicStoreCollection[];
  query?: StorefrontBrowseQuery;
  total?: number;
  page?: number;
  totalPages?: number;
  basePath?: string;
  lockCollection?: boolean;
}

const DEFAULT_QUERY: StorefrontBrowseQuery = {
  search: "",
  collection: "all",
  availability: "all",
  minPrice: undefined,
  maxPrice: undefined,
  sort: "newest",
  page: 1,
  pageSize: 12,
};

function buildStorefrontUrl(
  basePath: string,
  paramsObj: Partial<StorefrontBrowseQuery>,
  anchor = "#catalog",
): string {
  const params = new URLSearchParams();
  if (paramsObj.search?.trim()) params.set("search", paramsObj.search.trim());
  if (paramsObj.collection && paramsObj.collection !== "all") {
    params.set("collection", paramsObj.collection);
  }
  if (paramsObj.availability && paramsObj.availability !== "all") {
    params.set("availability", paramsObj.availability);
  }
  if (paramsObj.minPrice !== undefined) params.set("minPrice", String(paramsObj.minPrice));
  if (paramsObj.maxPrice !== undefined) params.set("maxPrice", String(paramsObj.maxPrice));
  if (paramsObj.sort && paramsObj.sort !== "newest") params.set("sort", paramsObj.sort);
  if (paramsObj.page && paramsObj.page > 1) params.set("page", String(paramsObj.page));
  const qs = params.toString();
  return `${basePath}${qs ? `?${qs}` : ""}${anchor}`;
}

export function StorefrontBrowser({
  store,
  products,
  collections,
  query = DEFAULT_QUERY,
  total,
  page = 1,
  totalPages = 1,
  basePath = `/store/${store.slug}`,
  lockCollection = false,
}: StorefrontBrowserProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState(query.search);
  const [selectedCollection, setSelectedCollection] = useState(query.collection);
  const [availability, setAvailability] = useState(query.availability);
  const [minPrice, setMinPrice] = useState(query.minPrice !== undefined ? String(query.minPrice) : "");
  const [maxPrice, setMaxPrice] = useState(query.maxPrice !== undefined ? String(query.maxPrice) : "");
  const [sort, setSort] = useState(query.sort);

  useEffect(() => {
    setSearch(query.search);
    setSelectedCollection(query.collection);
    setAvailability(query.availability);
    setMinPrice(query.minPrice !== undefined ? String(query.minPrice) : "");
    setMaxPrice(query.maxPrice !== undefined ? String(query.maxPrice) : "");
    setSort(query.sort);
  }, [query.search, query.collection, query.availability, query.minPrice, query.maxPrice, query.sort]);

  const displayedTotal = total ?? products.length;
  const hasActiveFilters =
    Boolean(query.search) ||
    (!lockCollection && query.collection !== "all") ||
    query.availability !== "all" ||
    query.minPrice !== undefined ||
    query.maxPrice !== undefined ||
    query.sort !== "newest";

  function applyFilters(overrides: Partial<StorefrontBrowseQuery> = {}) {
    const parsedMin = minPrice.trim() ? Number(minPrice.trim()) : undefined;
    const parsedMax = maxPrice.trim() ? Number(maxPrice.trim()) : undefined;

    const next: Partial<StorefrontBrowseQuery> = {
      search: overrides.search !== undefined ? overrides.search : search,
      collection: lockCollection
        ? undefined
        : overrides.collection !== undefined
          ? overrides.collection
          : selectedCollection,
      availability:
        overrides.availability !== undefined ? overrides.availability : availability,
      minPrice:
        overrides.minPrice !== undefined
          ? overrides.minPrice
          : Number.isFinite(parsedMin) && (parsedMin ?? -1) >= 0
            ? parsedMin
            : undefined,
      maxPrice:
        overrides.maxPrice !== undefined
          ? overrides.maxPrice
          : Number.isFinite(parsedMax) && (parsedMax ?? -1) >= 0
            ? parsedMax
            : undefined,
      sort: overrides.sort !== undefined ? overrides.sort : sort,
      page: overrides.page ?? 1,
    };

    startTransition(() => {
      router.push(buildStorefrontUrl(basePath, next));
    });
  }

  return (
    <section id="catalog" className="scroll-mt-24">
      <div className="mb-7 space-y-4 border-b border-border/70 pb-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">The collection</p>
            <h2 className="mt-2 font-editorial text-3xl sm:text-4xl">Pieces to discover</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {displayedTotal} {displayedTotal === 1 ? "piece" : "pieces"}
              {hasActiveFilters ? " matching your selection" : ""}
            </p>
          </div>
          {hasActiveFilters ? (
            <Link href={`${basePath}#catalog`}>
              <Button type="button" variant="outline" size="sm" className="rounded-none bg-white">
                <X className="h-3.5 w-3.5" aria-hidden="true" />
                Clear filters
              </Button>
            </Link>
          ) : null}
        </div>

        <form
          onSubmit={(event) => {
            event.preventDefault();
            applyFilters();
          }}
          className="space-y-3"
          aria-label="Search and filter storefront products"
        >
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <label className="sr-only" htmlFor="storefront-search">
                Search products
              </label>
              <input
                id="storefront-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search pieces by name, details, or SKU"
                className="min-h-11 w-full rounded-none border border-input bg-white pl-10 pr-4 text-sm outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/20"
              />
            </div>
            <Button
              type="submit"
              disabled={pending}
              className="min-h-11 shrink-0 rounded-none px-6 text-xs uppercase tracking-[0.14em]"
            >
              {pending ? "Searching…" : "Apply"}
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            {!lockCollection ? (
              <div>
                <label htmlFor="storefront-collection" className="sr-only">
                  Filter by collection
                </label>
                <select
                  id="storefront-collection"
                  value={selectedCollection}
                  onChange={(event) => {
                    const val = event.target.value;
                    setSelectedCollection(val);
                    applyFilters({ collection: val });
                  }}
                  className="min-h-11 w-full rounded-none border border-input bg-white px-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/20"
                >
                  <option value="all">All collections</option>
                  {collections.map((collection) => (
                    <option key={collection.id} value={collection.slug}>
                      {collection.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}

            <div>
              <label htmlFor="storefront-availability" className="sr-only">
                Filter by availability
              </label>
              <select
                id="storefront-availability"
                value={availability}
                onChange={(event) => {
                  const val = event.target.value as StorefrontBrowseQuery["availability"];
                  setAvailability(val);
                  applyFilters({ availability: val });
                }}
                className="min-h-11 w-full rounded-none border border-input bg-white px-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/20"
              >
                <option value="all">All availability</option>
                <option value="in_stock">In stock only</option>
              </select>
            </div>

            <div>
              <label htmlFor="storefront-min-price" className="sr-only">
                Minimum price
              </label>
              <input
                id="storefront-min-price"
                type="number"
                min={0}
                step="0.01"
                value={minPrice}
                onChange={(event) => setMinPrice(event.target.value)}
                placeholder={`Min price (${store.currency})`}
                className="min-h-11 w-full rounded-none border border-input bg-white px-3.5 text-sm outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/20"
              />
            </div>

            <div>
              <label htmlFor="storefront-max-price" className="sr-only">
                Maximum price
              </label>
              <input
                id="storefront-max-price"
                type="number"
                min={0}
                step="0.01"
                value={maxPrice}
                onChange={(event) => setMaxPrice(event.target.value)}
                placeholder={`Max price (${store.currency})`}
                className="min-h-11 w-full rounded-none border border-input bg-white px-3.5 text-sm outline-none placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-ring/20"
              />
            </div>

            <div>
              <label htmlFor="storefront-sort" className="sr-only">
                Sort products
              </label>
              <select
                id="storefront-sort"
                value={sort}
                onChange={(event) => {
                  const val = event.target.value as StorefrontBrowseQuery["sort"];
                  setSort(val);
                  applyFilters({ sort: val });
                }}
                className="min-h-11 w-full rounded-none border border-input bg-white px-3.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-ring/20"
              >
                <option value="newest">Newest arrivals</option>
                <option value="price_asc">Price: Low to high</option>
                <option value="price_desc">Price: High to low</option>
              </select>
            </div>
          </div>
        </form>
      </div>

      {products.length === 0 && !hasActiveFilters ? (
        <div className="border border-dashed border-border bg-white/50 px-6 py-16 text-center">
          <p className="eyebrow">Nothing published yet</p>
          <h3 className="mt-3 font-editorial text-2xl">This collection is being prepared.</h3>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            Published products will appear here when the store adds them.
          </p>
        </div>
      ) : products.length === 0 ? (
        <div className="border border-dashed border-border bg-white/50 px-6 py-14 text-center">
          <p className="font-editorial text-2xl">No matching pieces</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Try widening your search, price range, or availability filter.
          </p>
          <Link href={`${basePath}#catalog`}>
            <Button type="button" variant="outline" size="sm" className="mt-5 rounded-none bg-white">
              Reset discovery filters
            </Button>
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-x-4 gap-y-9 sm:gap-x-6 sm:gap-y-12 lg:grid-cols-3 xl:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} store={store} product={product} />
            ))}
          </div>

          {totalPages > 1 ? (
            <nav
              aria-label="Storefront pagination"
              className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border/70 pt-6 text-xs text-muted-foreground"
            >
              <span>
                Page {page} of {totalPages} ({displayedTotal} pieces)
              </span>
              <div className="flex gap-2">
                {page > 1 ? (
                  <Link
                    href={buildStorefrontUrl(basePath, {
                      ...query,
                      collection: lockCollection ? undefined : query.collection,
                      page: page - 1,
                    })}
                  >
                    <Button variant="outline" size="sm" className="rounded-none bg-white">
                      <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                      Previous
                    </Button>
                  </Link>
                ) : (
                  <Button variant="outline" size="sm" className="rounded-none bg-white" disabled>
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Previous
                  </Button>
                )}

                {page < totalPages ? (
                  <Link
                    href={buildStorefrontUrl(basePath, {
                      ...query,
                      collection: lockCollection ? undefined : query.collection,
                      page: page + 1,
                    })}
                  >
                    <Button variant="outline" size="sm" className="rounded-none bg-white">
                      Next
                      <ChevronRight className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </Link>
                ) : (
                  <Button variant="outline" size="sm" className="rounded-none bg-white" disabled>
                    Next
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                )}
              </div>
            </nav>
          ) : null}
        </>
      )}
    </section>
  );
}
