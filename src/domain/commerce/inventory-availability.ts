const MAX_CART_QUANTITY = 99;

function normalizedInventoryQuantity(availableQuantity: number): number {
  if (!Number.isFinite(availableQuantity)) return 0;
  return Math.max(0, Math.trunc(availableQuantity));
}

export function getMaxSelectableQuantity(availableQuantity: number): number {
  return Math.min(MAX_CART_QUANTITY, normalizedInventoryQuantity(availableQuantity));
}

export function clampCartQuantityToAvailability(
  requestedQuantity: number,
  availableQuantity: number,
): number {
  const maximum = getMaxSelectableQuantity(availableQuantity);
  if (maximum === 0) return 0;

  const requested = Number.isFinite(requestedQuantity) ? Math.trunc(requestedQuantity) : 1;
  return Math.min(maximum, Math.max(1, requested));
}

export function getInventoryAvailabilityLabel(availableQuantity: number): string {
  const available = normalizedInventoryQuantity(availableQuantity);
  if (available === 0) return "Currently unavailable";
  return `In stock · ${available} available`;
}
