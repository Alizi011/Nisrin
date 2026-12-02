export type DraftVariantInput = { sku: string; label: string; priceOre: number }

export function isDraftVariantInput(input: DraftVariantInput): boolean {
  return /^[A-Z0-9][A-Z0-9._-]{0,79}$/.test(input.sku) &&
    input.label.trim().length > 0 &&
    new TextEncoder().encode(input.label.trim()).length <= 100 &&
    Number.isSafeInteger(input.priceOre) && input.priceOre >= 1 && input.priceOre <= 100000000
}

export function isDraftVariantReceipt(value: unknown, productId: number, input: DraftVariantInput): boolean {
  if (!value || typeof value !== 'object') return false
  const receipt = value as Record<string, unknown>
  if (receipt.created !== true || receipt.productId !== productId ||
      typeof receipt.variantId !== 'number' || !Number.isSafeInteger(receipt.variantId) ||
      receipt.variantId < 1 || !receipt.variant || typeof receipt.variant !== 'object') return false
  const variant = receipt.variant as Record<string, unknown>
  return variant.sku === input.sku && variant.label === input.label.trim() &&
    variant.priceOre === input.priceOre && variant.isActive === false
}
