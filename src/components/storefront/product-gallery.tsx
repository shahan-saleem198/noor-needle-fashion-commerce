"use client";

import { useState, type KeyboardEvent } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { PublicProductImage } from "@/domain/storefront/types";
import { ProductPhoto } from "@/components/storefront/product-card";

export function getGalleryImageIndex(current: number, count: number, direction: -1 | 1): number {
  if (count <= 1) return 0;
  const normalizedCurrent = ((current % count) + count) % count;
  return (normalizedCurrent + direction + count) % count;
}

export function ProductGallery({ name, images }: { name: string; images: PublicProductImage[] }) {
  const [activeImage, setActiveImage] = useState(0);
  const current = images[activeImage];
  const moveImage = (direction: -1 | 1) => {
    setActiveImage((index) => getGalleryImageIndex(index, images.length, direction));
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (images.length <= 1) return;
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      moveImage(-1);
    } else if (event.key === "ArrowRight") {
      event.preventDefault();
      moveImage(1);
    }
  };

  return (
    <section
      aria-label={`${name} image gallery`}
      aria-roledescription="carousel"
      className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      onKeyDown={handleKeyDown}
      tabIndex={images.length > 1 ? 0 : undefined}
    >
      <div className="relative aspect-[4/5] overflow-hidden bg-secondary/50 lg:aspect-[0.88]">
        <ProductPhoto imageUrl={current?.image_url} alt={current?.alt_text || name} />
        {images.length > 1 ? (
          <>
            <button
              type="button"
              onClick={() => moveImage(-1)}
              aria-label="Show previous product image"
              className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/90 text-foreground shadow-sm transition hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => moveImage(1)}
              aria-label="Show next product image"
              className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/90 text-foreground shadow-sm transition hover:bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
            <span
              className="absolute bottom-3 right-3 rounded-full bg-background/90 px-3 py-1.5 text-xs font-medium tabular-nums text-foreground"
              aria-live="polite"
              aria-atomic="true"
            >
              {activeImage + 1} / {images.length}
            </span>
          </>
        ) : null}
      </div>
      {images.length > 1 ? (
        <div className="mt-3 grid grid-cols-5 gap-2 sm:grid-cols-6" aria-label="Choose product image">
          {images.map((image, index) => (
            <button key={image.id} type="button" onClick={() => setActiveImage(index)} aria-label={`Show image ${index + 1} of ${images.length}`} aria-pressed={activeImage === index} className={`aspect-[4/5] overflow-hidden border ${activeImage === index ? "border-primary" : "border-border"}`}>
              <ProductPhoto imageUrl={image.image_url} alt={image.alt_text || `${name}, view ${index + 1}`} />
            </button>
          ))}
        </div>
      ) : null}
      {images.length === 1 ? <p className="mt-2 text-xs text-muted-foreground">One product image</p> : null}
    </section>
  );
}
