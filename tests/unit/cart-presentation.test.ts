import { describe, expect, it } from "vitest";
import {
  canIncreaseCartQuantity,
  getCartAvailabilityMessage,
} from "@/domain/commerce/cart-presentation";

describe("cart presentation", () => {
  it("allows quantity increases only below both stock and the existing cart cap", () => {
    expect(canIncreaseCartQuantity(2, 3)).toBe(true);
    expect(canIncreaseCartQuantity(3, 3)).toBe(false);
    expect(canIncreaseCartQuantity(1, 0)).toBe(false);
    expect(canIncreaseCartQuantity(98, 120)).toBe(true);
    expect(canIncreaseCartQuantity(99, 120)).toBe(false);
  });

  it("explains stock constraints without implying unsupported product data", () => {
    expect(getCartAvailabilityMessage(1, 4, true)).toBe("4 available");
    expect(getCartAvailabilityMessage(3, 2, false)).toBe(
      "Only 2 in stock. Reduce the quantity to continue.",
    );
    expect(getCartAvailabilityMessage(1, 0, false)).toBe(
      "Out of stock. Remove this item to continue.",
    );
    expect(getCartAvailabilityMessage(1, 3, false)).toBe("This item is currently unavailable.");
  });
});
