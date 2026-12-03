import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { parseLedgerCartQuote } from '../src/services/nisrinLedgerCartQuote.ts'

const requested = [{ sku: 'A', quantity: 2 }, { sku: 'B', quantity: 1 }]
const quote = { quoteOnly:true, reserved:false, currency:'NOK', subtotalOre:500,
  lines:[{sku:'B',quantity:1,unitPriceOre:300,lineTotalOre:300},
    {sku:'A',quantity:2,unitPriceOre:100,lineTotalOre:200}],
  paid:false,orderConfirmed:false,paymentAvailable:false }

test('accepts only the exact cart and server prices, independent of response ordering', () => {
  assert.deepEqual(parseLedgerCartQuote(quote,requested),quote)
})
test('rejects stale cart, duplicate or missing SKU, incorrect arithmetic and fake order state', () => {
  for (const changed of [
    {reserved:true},{paid:true},{orderConfirmed:true},{paymentAvailable:true},{quoteOnly:false},
    {subtotalOre:499},{currency:'USD'},{lines:[quote.lines[0],quote.lines[0]]},
    {lines:[{...quote.lines[0],quantity:2},quote.lines[1]]},
    {lines:[{...quote.lines[0],lineTotalOre:301},quote.lines[1]]},
    {lines:[{...quote.lines[0],sku:'C'},quote.lines[1]]},
    {lines:[{...quote.lines[0],unitPriceOre:'300'},quote.lines[1]]}
  ]) assert.throws(() => parseLedgerCartQuote({...quote,...changed},requested))
  assert.throws(() => parseLedgerCartQuote(quote,[{sku:'A',quantity:1}]))
})
test('real cart preview retains DEV gate, credentialed session and CSRF; legacy is separate opt-in', () => {
  const source = readFileSync(new URL('../src/services/nisrinLedgerCartQuote.ts', import.meta.url),'utf8')
  assert.match(source,/import\.meta\.env\.DEV/)
  assert.match(source,/VITE_NISRIN_ENABLE_DRAFT_CHECKOUT/)
  assert.match(source,/credentials: 'include'/)
  assert.match(source,/const csrfToken = await getOrderCsrfToken\(signal\)/)
  assert.match(source,/'X-CSRF-Token': csrfToken/)
  assert.match(source,/\/order-drafts\/quote/)
  const modal = readFileSync(new URL('../src/components/CheckoutModal.tsx', import.meta.url),'utf8')
  assert.match(modal,/VITE_NISRIN_ENABLE_LEGACY_DRAFT_TEST === 'true'/)
  assert.match(modal,/quotePreviewEnabled && !previewEnabled/)
})
