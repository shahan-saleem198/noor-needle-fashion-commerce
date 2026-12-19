"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ORDER_STATUSES, type OrderListQuery } from "@/domain/commerce/types";

const statusLabels: Record<string, string> = {
  awaiting_payment: "Awaiting payment",
  confirmed: "Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export function OrdersFilterBar({ tenantSlug, query }: { tenantSlug: string; query: OrderListQuery }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState(query.search);
  const [status, setStatus] = useState(query.status);
  const [dateFrom, setDateFrom] = useState(query.dateFrom);
  const [dateTo, setDateTo] = useState(query.dateTo);
  const [sort, setSort] = useState(query.sort);

  const hasActiveFilters =
    Boolean(query.search) ||
    query.status !== "all" ||
    Boolean(query.dateFrom) ||
    Boolean(query.dateTo) ||
    query.sort !== "newest";

  function applyFilters(next: Partial<OrderListQuery>) {
    const merged = {
      search: next.search ?? search,
      status: next.status ?? status,
      dateFrom: next.dateFrom ?? dateFrom,
      dateTo: next.dateTo ?? dateTo,
      sort: next.sort ?? sort,
    };

    const params = new URLSearchParams();
    if (merged.search.trim()) params.set("search", merged.search.trim());
    if (merged.status !== "all") params.set("status", merged.status);
    if (merged.dateFrom) params.set("dateFrom", merged.dateFrom);
    if (merged.dateTo) params.set("dateTo", merged.dateTo);
    if (merged.sort !== "newest") params.set("sort", merged.sort);

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/dashboard/${tenantSlug}/orders?${qs}` : `/dashboard/${tenantSlug}/orders`);
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        applyFilters({ search });
      }}
      className="space-y-3 rounded-xl border border-border bg-secondary/30 p-3.5 sm:p-4"
      aria-label="Filter and sort orders"
    >
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <label htmlFor="orders-search" className="sr-only">
            Search by order number, customer name, or email
          </label>
          <Input
            id="orders-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search order number, customer name, or email"
            className="bg-white pl-9"
          />
        </div>
        <div className="flex gap-2">
          <Button type="submit" variant="secondary" disabled={pending} className="shrink-0">
            {pending ? "Filtering…" : "Search"}
          </Button>
          {hasActiveFilters ? (
            <Link href={`/dashboard/${tenantSlug}/orders`}>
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
          <label htmlFor="orders-status-filter" className="mb-1 block text-xs font-medium text-muted-foreground">
            Order status
          </label>
          <Select
            id="orders-status-filter"
            value={status}
            onChange={(event) => {
              const val = event.target.value as OrderListQuery["status"];
              setStatus(val);
              applyFilters({ status: val });
            }}
            className="bg-white"
          >
            <option value="all">All statuses</option>
            {ORDER_STATUSES.map((item) => (
              <option key={item} value={item}>
                {statusLabels[item]}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label htmlFor="orders-date-from" className="mb-1 block text-xs font-medium text-muted-foreground">
            From date
          </label>
          <Input
            id="orders-date-from"
            type="date"
            value={dateFrom}
            onChange={(event) => {
              const val = event.target.value;
              setDateFrom(val);
              applyFilters({ dateFrom: val });
            }}
            className="bg-white"
          />
        </div>

        <div>
          <label htmlFor="orders-date-to" className="mb-1 block text-xs font-medium text-muted-foreground">
            To date
          </label>
          <Input
            id="orders-date-to"
            type="date"
            value={dateTo}
            onChange={(event) => {
              const val = event.target.value;
              setDateTo(val);
              applyFilters({ dateTo: val });
            }}
            className="bg-white"
          />
        </div>

        <div>
          <label htmlFor="orders-sort" className="mb-1 block text-xs font-medium text-muted-foreground">
            Sort by
          </label>
          <Select
            id="orders-sort"
            value={sort}
            onChange={(event) => {
              const val = event.target.value as OrderListQuery["sort"];
              setSort(val);
              applyFilters({ sort: val });
            }}
            className="bg-white"
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
          </Select>
        </div>
      </div>
    </form>
  );
}
