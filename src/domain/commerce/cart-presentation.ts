import { getMaxSelectableQuantity } from "@/domain/commerce/inventory-availability";

export function canIncreaseCartQuantity(quantity: number, inventoryQuantity: number): boolean {
  return quantity < getMaxSelectableQuantity(inventoryQuantity);
}

export function getCartAvailabilityMessage(
  quantity: number,
  inventoryQuantity: number,
  available: boolean,
): string {
  if (inventoryQuantity <= 0) return "Out of stock. Remove this item to continue.";
  if (quantity > inventoryQuantity) {
    return `Only ${inventoryQuantity} in stock. Reduce the quantity to continue.`;
  }
  if (!available) return "This item is currently unavailable.";
  return `${inventoryQuantity} available`;
}
