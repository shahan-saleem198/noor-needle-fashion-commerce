"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Search, X } from "lucide-react";
import type { AdminTenantListQuery } from "@/domain/admin/types";
import { PLAN_TIERS, TENANT_STATUSES } from "@/domain/tenant/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export function AdminTenantsFilterBar({ query }: { query: AdminTenantListQuery }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState(query.search);
  const [status, setStatus] = useState(query.status);
  const [planTier, setPlanTier] = useState(query.planTier);
  const [sort, setSort] = useState(query.sort);

  const hasActiveFilters =
    Boolean(query.search) ||
    query.status !== "all" ||
    query.planTier !== "all" ||
    query.sort !== "newest";

  function applyFilters(next: Partial<AdminTenantListQuery>) {
    const merged = {
      search: next.search ?? search,
      status: next.status ?? status,
      planTier: next.planTier ?? planTier,
      sort: next.sort ?? sort,
    };

    const params = new URLSearchParams();
    if (merged.search.trim()) params.set("search", merged.search.trim());
    if (merged.status !== "all") params.set("status", merged.status);
    if (merged.planTier !== "all") params.set("planTier", merged.planTier);
    if (merged.sort !== "newest") params.set("sort", merged.sort);

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/admin/tenants?${qs}` : "/admin/tenants");
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        applyFilters({ search });
      }}
      className="space-y-3 rounded-xl border border-border bg-secondary/30 p-3.5 sm:p-4"
      aria-label="Filter and sort platform stores"
    >
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search store name, slug, or custom domain..."
            className="bg-white pl-9"
            aria-label="Search stores"
          />
        </div>
        <Button type="submit" variant="outline" className="bg-white" disabled={pending}>
          {pending ? "Searching..." : "Search"}
        </Button>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-3 lg:flex lg:flex-wrap lg:items-center">
        <Select
          aria-label="Filter by store status"
          className="bg-white lg:w-44"
          value={status}
          onChange={(event) => {
            const nextStatus = event.target.value as AdminTenantListQuery["status"];
            setStatus(nextStatus);
            applyFilters({ status: nextStatus });
          }}
        >
          <option value="all">All statuses</option>
          {TENANT_STATUSES.map((item) => (
            <option key={item} value={item} className="capitalize">
              Status: {item}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Filter by plan tier"
          className="bg-white lg:w-44"
          value={planTier}
          onChange={(event) => {
            const nextPlan = event.target.value as AdminTenantListQuery["planTier"];
            setPlanTier(nextPlan);
            applyFilters({ planTier: nextPlan });
          }}
        >
          <option value="all">All plans</option>
          {PLAN_TIERS.map((tier) => (
            <option key={tier} value={tier} className="capitalize">
              Plan: {tier}
            </option>
          ))}
        </Select>

        <Select
          aria-label="Sort stores"
          className="bg-white lg:w-44"
          value={sort}
          onChange={(event) => {
            const nextSort = event.target.value as AdminTenantListQuery["sort"];
            setSort(nextSort);
            applyFilters({ sort: nextSort });
          }}
        >
          <option value="newest">Newest first</option>
          <option value="oldest">Oldest first</option>
          <option value="name_asc">Name (A–Z)</option>
        </Select>

        {hasActiveFilters ? (
          <Link href="/admin/tenants" className="lg:ml-auto">
            <Button type="button" size="sm" variant="ghost" className="w-full lg:w-auto">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear filters
            </Button>
          </Link>
        ) : null}
      </div>
    </form>
  );
}
