import Link from "next/link";
import type { PublicStore, PublicStoreProduct } from "@/domain/storefront/types";

export function formatStorePrice(value: number, currency: string): string {
  return new Intl.NumberFormat(undefined, { style: "currency", currency: currency.toUpperCase() }).format(Number(value));
}

export function ProductPhoto({
  imageUrl,
  alt,
  className = "",
}: {
  imageUrl?: string;
  alt: string;
  className?: string;
}) {
  if (imageUrl) {
    return (
      // Merchant-supplied HTTPS URLs are validated in StorefrontService; direct img keeps arbitrary merchant hosts out of next.config.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={imageUrl} alt={alt} loading="lazy" referrerPolicy="no-referrer" className={`h-full w-full object-cover ${className}`} />
    );
  }

  return (
    <div className={`editorial-panel flex h-full w-full flex-col items-center justify-center gap-3 border border-border/50 text-center ${className}`} role="img" aria-label="No product photography provided">
      <span className="h-px w-12 bg-primary/30" aria-hidden="true" />
      <span className="max-w-[10rem] text-[0.62rem] font-medium uppercase tracking-[0.18em] text-muted-foreground">Image not provided</span>
      <span className="h-px w-12 bg-primary/30" aria-hidden="true" />
    </div>
  );
}

export function ProductCard({ store, product }: { store: PublicStore; product: PublicStoreProduct }) {
  const root = `/store/${store.slug}`;
  const isAvailable = product.inventory_quantity > 0;
  const hasCompareAt = product.compare_at_price !== null && product.compare_at_price > product.price;
  return (
    <article className="group min-w-0">
      <Link href={`${root}/products/${product.slug}`} className="block">
        <div className="relative aspect-[4/5] overflow-hidden bg-secondary/50">
          <ProductPhoto imageUrl={product.images[0]?.image_url} alt={product.images[0]?.alt_text || product.name} className="transition duration-700 group-hover:scale-[1.025]" />
          <span className="absolute left-3 top-3 bg-background/90 px-2.5 py-1 text-[0.58rem] font-semibold uppercase tracking-[0.15em] text-foreground">
            {isAvailable ? "Available" : "Sold out"}
          </span>
        </div>
        <div className="pt-4">
          <div className="flex items-start justify-between gap-3">
            <h3 className="font-editorial text-xl leading-tight transition group-hover:text-primary">{product.name}</h3>
            <div className="shrink-0 pt-1 text-right tabular-nums">
              <p className="text-sm font-medium">{formatStorePrice(product.price, store.currency)}</p>
              {hasCompareAt ? (
                <p className="text-xs text-muted-foreground line-through">
                  {formatStorePrice(product.compare_at_price!, store.currency)}
                </p>
              ) : null}
            </div>
          </div>
          {product.collections.length ? <p className="mt-2 text-[0.62rem] uppercase tracking-[0.15em] text-muted-foreground">{product.collections[0]?.name}</p> : null}
        </div>
      </Link>
    </article>
  );
}
