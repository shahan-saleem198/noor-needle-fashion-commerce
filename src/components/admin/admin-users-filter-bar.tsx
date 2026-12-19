"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Search, X } from "lucide-react";
import type { AdminUserListQuery } from "@/domain/admin/types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";

export function AdminUsersFilterBar({ query }: { query: AdminUserListQuery }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [search, setSearch] = useState(query.search);
  const [classification, setClassification] = useState(query.classification);

  const hasActiveFilters = Boolean(query.search) || query.classification !== "all";

  function applyFilters(next: Partial<AdminUserListQuery>) {
    const merged = {
      search: next.search ?? search,
      classification: next.classification ?? classification,
    };

    const params = new URLSearchParams();
    if (merged.search.trim()) params.set("search", merged.search.trim());
    if (merged.classification !== "all") params.set("classification", merged.classification);

    const qs = params.toString();
    startTransition(() => {
      router.push(qs ? `/admin/users?${qs}` : "/admin/users");
    });
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        applyFilters({ search });
      }}
      className="space-y-3 rounded-xl border border-border bg-secondary/30 p-3.5 sm:p-4"
      aria-label="Filter platform users"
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
            placeholder="Search by full name or email address..."
            className="bg-white pl-9"
            aria-label="Search platform users"
          />
        </div>
        <Button type="submit" variant="outline" className="bg-white" disabled={pending}>
          {pending ? "Searching..." : "Search"}
        </Button>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <Select
          aria-label="Filter by account classification"
          className="bg-white sm:w-56"
          value={classification}
          onChange={(event) => {
            const nextClass = event.target.value as AdminUserListQuery["classification"];
            setClassification(nextClass);
            applyFilters({ classification: nextClass });
          }}
        >
          <option value="all">All accounts</option>
          <option value="vendor_member">Vendor & team members</option>
          <option value="customer_only">Customer profiles (no store)</option>
          <option value="platform_admin">Platform Super Admins</option>
        </Select>

        {hasActiveFilters ? (
          <Link href="/admin/users" className="ml-auto">
            <Button type="button" size="sm" variant="ghost">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear filters
            </Button>
          </Link>
        ) : null}
      </div>
    </form>
  );
}
