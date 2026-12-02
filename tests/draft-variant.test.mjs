import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { isDraftVariantInput, isDraftVariantReceipt } from '../src/services/nisrinDraftVariant.ts'

const input = { sku: 'TEST-200', label: '200 ml', priceOre: 39900 }
test('validates variant inputs and rejects fractional prices and overlong UTF-8 labels', () => {
  assert.equal(isDraftVariantInput(input), true)
  for (const v of [
    { ...input, sku: 'bad sku' }, { ...input, label: ' ' },
    { ...input, label: 'ø'.repeat(51) }, { ...input, priceOre: 1.2 },
    { ...input, priceOre: 0 }, { ...input, priceOre: 100000001 },
  ]) assert.equal(isDraftVariantInput(v), false)
})
test('only exact server receipt for the inactive variant confirms success', () => {
  const result = { created: true, productId: 2, variantId: 4, variant: { ...input, isActive: false } }
  assert.equal(isDraftVariantReceipt(result, 2, input), true)
  for (const value of [
    null, { updated: true, id: 2 }, { ...result, productId: 3 },
    { ...result, variantId: 0 }, { ...result, variant: { ...result.variant, isActive: true } },
    { ...result, variant: { ...result.variant, priceOre: 1 } },
  ]) assert.equal(isDraftVariantReceipt(value, 2, input), false)
})
test('uses existing authenticated server API and guards private draft form', () => {
  const api = readFileSync(new URL('../src/services/nisrinAdminApi.ts', import.meta.url), 'utf8')
  const page = readFileSync(new URL('../src/pages/AdminProductsPanel.tsx', import.meta.url), 'utf8')
  const form = readFileSync(new URL('../src/pages/AdminAddDraftVariant.tsx', import.meta.url), 'utf8')
  assert.ok(api.includes('/admin/products/${id}/variants'))
  assert.ok(api.includes("const csrfToken = await getOrderCsrfToken()"))
  assert.ok(api.includes("isDraftVariantReceipt(result, id, normalized)"))
  assert.ok(page.includes("editingId === null && product.status === 'draft' && product.complianceStatus !== 'approved'"))
  assert.ok(form.includes('await addDraftVariant(productId, input)'))
  assert.ok(form.includes('await onCreated()'))
})
