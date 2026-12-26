/**
 * Formats a numeric rupee amount using Indian numbering (INR) without decimals.
 */
export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Computes integer percentage savings between MRP and selling price.
 */
export function computeDiscountPercent(regularPrice: number, sellingPrice: number): number {
  if (!regularPrice || regularPrice <= sellingPrice) return 0;
  return Math.round(((regularPrice - sellingPrice) / regularPrice) * 100);
}
