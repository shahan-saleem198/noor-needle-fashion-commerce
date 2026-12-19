import { describe, expect, it } from "vitest";
import { getGalleryImageIndex } from "@/components/storefront/product-gallery";

describe("product gallery image navigation", () => {
  it("moves to the next image and wraps to the first image", () => {
    expect(getGalleryImageIndex(0, 3, 1)).toBe(1);
    expect(getGalleryImageIndex(2, 3, 1)).toBe(0);
  });

  it("moves to the previous image and wraps to the last image", () => {
    expect(getGalleryImageIndex(2, 3, -1)).toBe(1);
    expect(getGalleryImageIndex(0, 3, -1)).toBe(2);
  });

  it("keeps the index at zero when there is at most one image", () => {
    expect(getGalleryImageIndex(0, 1, 1)).toBe(0);
    expect(getGalleryImageIndex(0, 0, -1)).toBe(0);
  });
});
