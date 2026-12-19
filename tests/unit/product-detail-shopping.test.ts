import { describe, expect, it } from "vitest";
import {
  clampCartQuantityToAvailability,
  getInventoryAvailabilityLabel,
  getMaxSelectableQuantity,
} from "@/domain/commerce/inventory-availability";

describe("product detail shopping availability", () => {
  it("shows truthful stock labels from the existing inventory quantity", () => {
    expect(getInventoryAvailabilityLabel(0)).toBe("Currently unavailable");
    expect(getInventoryAvailabilityLabel(1)).toBe("In stock · 1 available");
    expect(getInventoryAvailabilityLabel(7)).toBe("In stock · 7 available");
    expect(getInventoryAvailabilityLabel(-3)).toBe("Currently unavailable");
  });

  it("clamps a selected quantity when available stock changes", () => {
    expect(clampCartQuantityToAvailability(6, 2)).toBe(2);
    expect(clampCartQuantityToAvailability(2, 8)).toBe(2);
    expect(clampCartQuantityToAvailability(0, 8)).toBe(1);
    expect(clampCartQuantityToAvailability(4, 0)).toBe(0);
  });

  it("respects the existing maximum cart quantity and rejects invalid inventory counts", () => {
    expect(getMaxSelectableQuantity(150)).toBe(99);
    expect(getMaxSelectableQuantity(Number.NaN)).toBe(0);
    expect(clampCartQuantityToAvailability(150, 150)).toBe(99);
  });
});
