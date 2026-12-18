export type VariantCorrection = {
  sku: string
  expectedLabel: string
  expectedPriceOre: number
  label: string
  priceOre: number
}

const bytes = (value: string) => new TextEncoder().encode(value).length

export function validVariantCorrection(input: VariantCorrection): boolean {
  return typeof input.sku === 'string' && input.sku.trim() !== '' && bytes(input.sku) <= 80 &&
    typeof input.expectedLabel === 'string' && bytes(input.expectedLabel) <= 400 &&
    Number.isSafeInteger(input.expectedPriceOre) && input.expectedPriceOre >= 0 &&
    input.expectedPriceOre <= 4294967295 &&
    typeof input.label === 'string' && input.label.trim() !== '' &&
    input.label === input.label.trim() && bytes(input.label) <= 100 &&
    Number.isSafeInteger(input.priceOre) && input.priceOre >= 1 && input.priceOre <= 100000000
}

export function validCorrectionReceipt(value: unknown, productId: number, input: VariantCorrection): boolean {
  if (!value || typeof value !== 'object') return false
  const receipt = value as Record<string, unknown>
  if (receipt.productId !== productId ||
      receipt.changed !== (input.label !== input.expectedLabel || input.priceOre !== input.expectedPriceOre) ||
      !receipt.variant || typeof receipt.variant !== 'object') return false
  const variant = receipt.variant as Record<string, unknown>
  return variant.sku === input.sku && variant.label === input.label &&
    variant.priceOre === input.priceOre && variant.isActive === false
}

export const PRIVATE_IMAGE_MAX = 4194304
export function privateImageType(type: string | null): boolean {
  return type === 'image/jpeg' || type === 'image/png' || type === 'image/webp'
}

export function validPrivateImage(blob: Blob, expectedType: string | null): boolean {
  return privateImageType(expectedType) && blob.type === expectedType &&
    blob.size > 0 && blob.size <= PRIVATE_IMAGE_MAX
}
