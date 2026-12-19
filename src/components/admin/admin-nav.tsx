"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LayoutDashboard, ScrollText, SlidersHorizontal, Store, Users } from "lucide-react";
import { cn } from "@/lib/utils";

interface AdminNavProps {
  layout: "sidebar" | "mobile";
}

const NAV_ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/admin/tenants", label: "Stores & plans", icon: Store, exact: false },
  { href: "/admin/users", label: "Users & vendors", icon: Users, exact: false },
  { href: "/admin/audit", label: "Audit log", icon: ScrollText, exact: false },
  { href: "/admin/config", label: "Configuration", icon: SlidersHorizontal, exact: false },
] as const;

export function AdminNav({ layout }: AdminNavProps) {
  const pathname = usePathname() ?? "";

  return (
    <nav
      aria-label={layout === "sidebar" ? "Platform admin sidebar navigation" : "Platform admin navigation"}
      className={layout === "sidebar" ? "space-y-1" : "grid gap-1 border-t border-border p-2"}
    >
      {NAV_ITEMS.map(({ href, label, icon: Icon, exact }) => {
        const isActive = exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex min-h-11 items-center gap-3 rounded-lg px-3.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
