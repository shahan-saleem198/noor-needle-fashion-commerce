"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import type { Collection, ProductListQuery } from "@/domain/catalog/types";

interface ProductsFilterBarProps {
  tenantSlug: string;
  query: ProductListQuery;
  collections: Pick<Collection, "id" | "name">[];
}

export function ProductsFilterBar({ tenantSlug, query, collections }: ProductsFilterBarProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState(query.search);
  const [status, setStatus] = useState(query.status);
  const [stock, setStock] = useState(query.stock);
  const [collectionId, setCollectionId] = useState(query.collectionId);
  const [sort, setSort] = useState(query.sort);

  const hasActiveFilters =
    Boolean(query.search) ||
    query.status !== "all" ||
    query.stock !== "all" ||
    query.collectionId !== "all" ||
    query.sort !== "newest";

  function applyFilters(next: Partial<ProductListQuery>) {
    const merged = {
      search: next.search ?? search,
      status: next.status ?? status,
      stock: next.stock ?? stock,
      collectionId: next.collectionId ?? collectionId,
      sort: next.sort ?? sort,
    };

    const params = new URLSearchParams();
    if (merged.search.trim()) params.set("search", merged.search.trim());
    if (merged.status !== "all") params.set("status", merged.status);
    if (merged.stock !== "all") params.set("stock", merged.stock);
    if (merged.collectionId !== "all") params.set("collectionId", merged.collectionId);
    if (merged.sort !== "newest") params.set("sort", merged.sort);

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/dashboard/${tenantSlug}/products?${qs}` : `/dashboard/${tenantSlug}/products`);
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        applyFilters({ search });
      }}
      className="space-y-3 rounded-xl border border-border bg-secondary/30 p-3.5 sm:p-4"
      aria-label="Filter and sort products"
    >
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <label htmlFor="products-search" className="sr-only">
            Search by product name or SKU
          </label>
          <Input
            id="products-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by product name or SKU"
            className="bg-white pl-9"
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" variant="secondary" disabled={pending} className="shrink-0">
            {pending ? "Filtering…" : "Search"}
          </Button>
          {hasActiveFilters ? (
            <Link href={`/dashboard/${tenantSlug}/products`}>
              <Button type="button" variant="outline" className="bg-white">
                <X className="h-4 w-4" aria-hidden="true" />
                Clear
              </Button>
            </Link>
          ) : null}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label htmlFor="products-status-filter" className="mb-1 block text-xs font-medium text-muted-foreground">
            Status
          </label>
          <Select
            id="products-status-filter"
            value={status}
            onChange={(event) => {
              const val = event.target.value as ProductListQuery["status"];
              setStatus(val);
              applyFilters({ status: val });
            }}
            className="bg-white"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </Select>
        </div>

        <div>
          <label htmlFor="products-stock-filter" className="mb-1 block text-xs font-medium text-muted-foreground">
            Stock level
          </label>
          <Select
            id="products-stock-filter"
            value={stock}
            onChange={(event) => {
              const val = event.target.value as ProductListQuery["stock"];
              setStock(val);
              applyFilters({ stock: val });
            }}
            className="bg-white"
          >
            <option value="all">All stock levels</option>
            <option value="in_stock">In stock (&gt; 0)</option>
            <option value="low_stock">Low stock (1–5)</option>
            <option value="out_of_stock">Out of stock (0)</option>
          </Select>
        </div>

        <div>
          <label htmlFor="products-collection-filter" className="mb-1 block text-xs font-medium text-muted-foreground">
            Collection
          </label>
          <Select
            id="products-collection-filter"
            value={collectionId}
            onChange={(event) => {
              const val = event.target.value;
              setCollectionId(val);
              applyFilters({ collectionId: val });
            }}
            className="bg-white"
          >
            <option value="all">All collections</option>
            {collections.map((collection) => (
              <option key={collection.id} value={collection.id}>
                {collection.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor="products-sort" className="mb-1 block text-xs font-medium text-muted-foreground">
            Sort by
          </label>
          <Select
            id="products-sort"
            value={sort}
            onChange={(event) => {
              const val = event.target.value as ProductListQuery["sort"];
              setSort(val);
              applyFilters({ sort: val });
            }}
            className="bg-white"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name_asc">Name (A–Z)</option>
            <option value="inventory_asc">Inventory (Low to High)</option>
            <option value="inventory_desc">Inventory (High to Low)</option>
          </Select>
        </div>
      </div>
    </form>
  );
}
