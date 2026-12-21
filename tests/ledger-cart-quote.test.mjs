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


test('accepts only a matching Norwegian destination and exact server shipping arithmetic', () => {
  const shipping = {shippingEstimateOnly:true, deliveryCountry:'NO', deliveryPostalCode:'0123',
    shippingOre:9900, estimatedTotalOre:10400}
  assert.deepEqual(parseLedgerCartQuote({...quote,...shipping},requested,'0123').shipping,
    {postalCode:'0123',shippingOre:9900,estimatedTotalOre:10400})
  assert.equal(parseLedgerCartQuote({...quote,...shipping,shippingOre:0,estimatedTotalOre:500},requested,'0123').shipping.shippingOre,0)
  for (const change of [
    {shippingEstimateOnly:false},{deliveryCountry:'SE'},{deliveryPostalCode:'1234'},
    {shippingOre:-1},{shippingOre:'9900'},{shippingOre:10000001},{estimatedTotalOre:10399},
    {paid:true},{reserved:true},{orderConfirmed:true}
  ]) assert.throws(() => parseLedgerCartQuote({...quote,...shipping,...change},requested,'0123'))
  assert.throws(() => parseLedgerCartQuote(quote,requested,'0123'))
  assert.throws(() => parseLedgerCartQuote({...quote,...shipping},requested))
  assert.throws(() => parseLedgerCartQuote({...quote,...shipping},requested,'123'))
})
test('real ledger shipping stays in the same development-only quote request', () => {
  const source = readFileSync(new URL('../src/services/nisrinLedgerCartQuote.ts', import.meta.url),'utf8')
  assert.match(source,/delivery: \{ country: 'NO', postalCode \}/)
  assert.match(source,/parseLedgerCartQuote\(await response.json\(\), lines, postalCode\)/)
  const ui = readFileSync(new URL('../src/components/LedgerCartQuote.tsx', import.meta.url),'utf8')
  assert.match(ui,/fetchLedgerCartQuote\(email, checkoutLines\(cart, products\), undefined, postalCode \|\| undefined\)/)
  assert.match(ui,/setPostalCode\(event.target.value\); setQuote\(null\)/)
  assert.match(ui,/quote.shipping.estimatedTotalOre/)
  assert.doesNotMatch(ui,/createUnpaidDraft|fetchShippingQuote/)
})
