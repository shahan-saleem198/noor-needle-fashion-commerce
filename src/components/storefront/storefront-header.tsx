"use client";

import Link from "next/link";
import { ArrowDown, Menu, X } from "lucide-react";
import { useRef, useState } from "react";
import type { PublicStore, PublicStoreCollection } from "@/domain/storefront/types";

interface StorefrontHeaderProps {
  store: PublicStore;
  collections: PublicStoreCollection[];
}

export function StorefrontHeader({ store, collections }: StorefrontHeaderProps) {
  const [open, setOpen] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const root = `/store/${store.slug}`;
  const logoUrl = store.branding.logoUrl;
  const tagline = store.branding.tagline || "The official store";

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/95 backdrop-blur">
      <div className="mx-auto flex min-h-[76px] max-w-7xl items-center justify-between gap-5 px-5 sm:px-8">
        <Link href={root} className="flex min-w-0 items-center gap-3" aria-label={`${store.name} home`} onClick={() => setOpen(false)}>
          {logoUrl && !logoFailed ? (
            // Validated merchant HTTPS logo URL; graceful hide on failure avoids breaking layout.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={logoUrl}
              alt={`${store.name} logo`}
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="h-9 w-9 shrink-0 object-contain"
            />
          ) : null}
          <span className="min-w-0">
            <span className="block truncate font-editorial text-2xl leading-none text-foreground sm:text-[1.8rem]">{store.name}</span>
            <span className="mt-1.5 block truncate text-[0.58rem] font-semibold uppercase tracking-[0.23em] text-muted-foreground">{tagline}</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Store navigation">
          <Link href={root} className="text-sm font-medium text-foreground/80 transition hover:text-primary">Shop all</Link>
          {collections.slice(0, 4).map((collection) => (
            <Link key={collection.id} href={`${root}/collections/${collection.slug}`} className="text-sm text-muted-foreground transition hover:text-foreground">
              {collection.name}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-6 md:flex">
          <Link href={`${root}#catalog`} className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-primary">
            Discover <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
          <Link href="/account" className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground transition hover:text-foreground">Account</Link>
          <Link href={`${root}/cart`} className="text-xs font-semibold uppercase tracking-[0.16em] text-foreground">Bag</Link>
        </div>

        <button
          ref={menuButtonRef}
          type="button"
          className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border bg-white text-foreground md:hidden"
          aria-label={open ? "Close store navigation" : "Open store navigation"}
          aria-expanded={open}
          aria-controls="storefront-mobile-nav"
          onClick={() => setOpen((value) => !value)}
        >
          {open ? <X className="h-5 w-5" aria-hidden="true" /> : <Menu className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>

      {open ? (
        <nav
          id="storefront-mobile-nav"
          className="border-t border-border/70 bg-background px-5 py-4 md:hidden"
          aria-label="Mobile store navigation"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
              menuButtonRef.current?.focus();
            }
          }}
        >
          <div className="mx-auto flex max-w-7xl flex-col">
            <Link href={root} onClick={() => setOpen(false)} className="border-b border-border/60 py-3 text-sm font-medium">Shop all</Link>
            {collections.map((collection) => (
              <Link key={collection.id} href={`${root}/collections/${collection.slug}`} onClick={() => setOpen(false)} className="border-b border-border/60 py-3 text-sm text-muted-foreground">
                {collection.name}
              </Link>
            ))}
            <Link href={`${root}#catalog`} onClick={() => setOpen(false)} className="py-3 text-sm font-semibold text-primary">Browse the catalog</Link>
            <Link href={`${root}/cart`} onClick={() => setOpen(false)} className="border-t border-border/60 py-3 text-sm font-semibold">Shopping bag</Link>
            <Link href="/account" onClick={() => setOpen(false)} className="border-t border-border/60 py-3 text-sm text-muted-foreground">Customer account</Link>
          </div>
        </nav>
      ) : null}
    </header>
  );
}
