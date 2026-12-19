"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  Layers,
  LayoutDashboard,
  Package,
  Palette,
  Settings,
  Users,
} from "lucide-react";
import { hasAnyRole } from "@/domain/tenant/rbac";
import type { TenantRole } from "@/domain/tenant/types";
import { cn } from "@/lib/utils";

interface WorkspaceNavProps {
  tenantSlug: string;
  role: TenantRole;
  layout: "sidebar" | "mobile";
}

export function WorkspaceNav({ tenantSlug, role, layout }: WorkspaceNavProps) {
  const pathname = usePathname() ?? "";
  const base = `/dashboard/${tenantSlug}`;
  const canManageOrders = hasAnyRole(role, ["owner", "admin", "merchandiser", "support"]);

  const items = [
    { href: base, label: "Overview", icon: LayoutDashboard, exact: true },
    { href: `${base}/products`, label: "Products", icon: Package, exact: false },
    { href: `${base}/collections`, label: "Collections", icon: Layers, exact: false },
    ...(canManageOrders
      ? [{ href: `${base}/orders`, label: "Orders", icon: ClipboardList, exact: false }]
      : []),
    { href: `${base}/team`, label: "Team & roles", icon: Users, exact: false },
    { href: `${base}/settings`, label: "Store settings", icon: Settings, exact: false },
    { href: `${base}/branding`, label: "Branding", icon: Palette, exact: false },
  ];

  return (
    <nav
      aria-label={layout === "sidebar" ? "Workspace sidebar navigation" : "Workspace navigation"}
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
