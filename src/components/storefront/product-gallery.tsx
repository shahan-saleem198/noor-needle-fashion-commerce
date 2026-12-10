"use client";

import { useState } from "react";
import type { PublicProductImage } from "@/domain/storefront/types";
import { ProductPhoto } from "@/components/storefront/product-card";

export function ProductGallery({ name, images }: { name: string; images: PublicProductImage[] }) {
  const [activeImage, setActiveImage] = useState(0);
  const current = images[activeImage];

  return (
    <section aria-label={`${name} image gallery`}>
      <div className="aspect-[4/5] overflow-hidden bg-secondary/50 lg:aspect-[0.88]">
        <ProductPhoto imageUrl={current?.image_url} alt={current?.alt_text || name} />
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
