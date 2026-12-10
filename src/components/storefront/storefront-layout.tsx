import type { ReactNode } from "react";
import Link from "next/link";
import type { PublicStore, PublicStoreCollection } from "@/domain/storefront/types";
import { StorefrontHeader } from "@/components/storefront/storefront-header";

export function StorefrontLayout({
  store,
  collections,
  children,
}: {
  store: PublicStore;
  collections: PublicStoreCollection[];
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <StorefrontHeader store={store} collections={collections} />
      <main>{children}</main>
      <footer className="mt-16 border-t border-border/80 bg-white/65">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-8 sm:px-8 md:flex-row md:items-end md:justify-between">
          <div>
            <Link href={`/store/${store.slug}`} className="font-editorial text-2xl">{store.name}</Link>
            <p className="mt-2 text-xs text-muted-foreground">The official online store.</p>
          </div>
          <div className="flex items-center gap-5 text-xs text-muted-foreground">
            <Link href={`/store/${store.slug}/cart`} className="font-semibold uppercase tracking-[0.13em] text-foreground">Shopping bag</Link>
            <p>Prices shown in {store.currency.toUpperCase()}.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
