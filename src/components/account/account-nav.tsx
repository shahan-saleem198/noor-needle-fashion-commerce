"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ClipboardList, LayoutGrid, User } from "lucide-react";
import { cn } from "@/lib/utils";

export function AccountNav({ layout }: { layout: "sidebar" | "mobile" }) {
  const pathname = usePathname() ?? "";
  const items = [
    { href: "/account", label: "Account overview", icon: LayoutGrid, exact: true },
    { href: "/account/orders", label: "Order lookup", icon: ClipboardList, exact: false },
    { href: "/account/profile", label: "Profile", icon: User, exact: false },
  ];

  return (
    <nav
      aria-label="Customer account navigation"
      className={layout === "sidebar" ? "space-y-1" : "grid gap-1 border-t border-border p-2"}
    >
      {items.map(({ href, label, icon: Icon, exact }) => {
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
