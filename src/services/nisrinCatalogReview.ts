// Only server-confirmed private review data; never infer compliance or publication.
export type Category = { id: string; label: string }
export type CatalogReview = {
  productId: number; status: string; complianceStatus: string
  missingFields: string[]; managedImageAvailable: boolean
  publicationAuthorized: false; manualComplianceReviewRequired: true
  variants: Array<{ sku: string; label: string; priceOre: number; isActive: boolean
    stockIssue: string; availableQty: number | null; issues: string[] }>
}

const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v)
const strings = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every(x => typeof x === 'string')

export function isCategoryId(v: unknown): v is string {
  return typeof v === 'string' && /^[1-9][0-9]{0,19}$/.test(v) &&
    (v.length < 20 || v <= '18446744073709551615')
}
export function parseCategories(v: unknown): Category[] | null {
  if (!object(v) || !Array.isArray(v.categories) || v.categories.length > 500) return null
  const ids = new Set<string>()
  const result: Category[] = []
  for (const entry of v.categories) {
    if (!object(entry) || !isCategoryId(entry.id) || typeof entry.label !== 'string' ||
        !entry.label.trim() || ids.has(entry.id)) return null
    ids.add(entry.id)
    result.push({ id: entry.id, label: entry.label })
  }
  return result
}
export function isCategoryReceipt(v: unknown, productId: number, expected: string | null, target: string | null): boolean {
  return object(v) && v.id === productId && v.categoryId === target && v.changed === (expected !== target)
}
export function parseCatalogReview(v: unknown, id: number): CatalogReview | null {
  if (!object(v) || v.productId !== id || typeof v.status !== 'string' ||
      typeof v.complianceStatus !== 'string' || !strings(v.missingFields) ||
      typeof v.managedImageAvailable !== 'boolean' ||
      v.publicationAuthorized !== false || v.manualComplianceReviewRequired !== true ||
      !Array.isArray(v.variants) || v.variants.length > 500) return null
  const variants: CatalogReview['variants'] = []
  const seen = new Set<string>()
  for (const item of v.variants) {
    if (!object(item) || typeof item.sku !== 'string' || !item.sku || seen.has(item.sku) ||
        typeof item.label !== 'string' || typeof item.priceOre !== 'number' ||
        !Number.isSafeInteger(item.priceOre) || typeof item.isActive !== 'boolean' ||
        typeof item.stockIssue !== 'string' || !strings(item.issues)) return null
    const qty = item.availableQty
    if (item.stockIssue === 'verified') {
      if (typeof qty !== 'number' || !Number.isSafeInteger(qty) || qty < 0 || qty > 1000000) return null
    } else if (!['unknown', 'expired_only', 'reconciliation_required'].includes(item.stockIssue) || qty !== null) return null
    seen.add(item.sku)
    variants.push({ sku: item.sku, label: item.label, priceOre: item.priceOre,
      isActive: item.isActive, stockIssue: item.stockIssue, availableQty: qty, issues: item.issues })
  }
  return { productId: id, status: v.status, complianceStatus: v.complianceStatus,
    missingFields: v.missingFields, managedImageAvailable: v.managedImageAvailable,
    publicationAuthorized: false, manualComplianceReviewRequired: true, variants }
}
