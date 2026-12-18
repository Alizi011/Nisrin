import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { validVariantCorrection, validCorrectionReceipt, validPrivateImage, privateImageType } from '../src/services/nisrinPrivateCatalog.ts'

const input = {sku:'SKU-1',expectedLabel:'30ml',expectedPriceOre:15900,label:'50ml',priceOre:18900}
const receipt = {productId:2,changed:true,variant:{sku:'SKU-1',label:'50ml',priceOre:18900,isActive:false}}

test('variant correction validates exact existing SKU, byte limits and integer prices', () => {
  assert.equal(validVariantCorrection(input),true)
  for (const bad of [{sku:''},{sku:'ø'.repeat(41)},{label:'ø'.repeat(51)},{label:' 50ml '},{label:''},
    {priceOre:0},{priceOre:1.5},{priceOre:100000001},{expectedPriceOre:4294967296}]) {
    assert.equal(validVariantCorrection({...input,...bad}),false)
  }
  assert.equal(validVariantCorrection({...input,expectedPriceOre:0}),true)
})
test('variant receipt must match identity, inactive status, price, label and change flag', () => {
  assert.equal(validCorrectionReceipt(receipt,2,input),true)
  for (const bad of [{...receipt,productId:3},{...receipt,changed:false},
    {...receipt,variant:{...receipt.variant,isActive:true}},{...receipt,variant:{...receipt.variant,sku:'sku-1'}},
    {...receipt,variant:{...receipt.variant,label:'other'}},{...receipt,variant:{...receipt.variant,priceOre:1}},{}]) {
    assert.equal(validCorrectionReceipt(bad,2,input),false)
  }
  assert.equal(validCorrectionReceipt({...receipt,changed:false},2,{...input,expectedLabel:'50ml',expectedPriceOre:18900}),true)
})
test('private preview rejects non-image, SVG, empty, oversized or mismatched blob', () => {
  for (const type of ['image/jpeg','image/png','image/webp']) {
    assert.equal(validPrivateImage(new Blob(['x'],{type}),type),true)
  }
  for (const type of ['text/html','image/svg+xml',null,'application/json']) assert.equal(privateImageType(type),false)
  assert.equal(validPrivateImage(new Blob([],{type:'image/png'}),'image/png'),false)
  assert.equal(validPrivateImage(new Blob([new Uint8Array(4194305)],{type:'image/png'}),'image/png'),false)
  assert.equal(validPrivateImage(new Blob(['x'],{type:'image/png'}),'image/webp'),false)
})
test('private routes and UI retain CSRF, no public media access and branch deployment guard', () => {
  const read = path => readFileSync(new URL(path,import.meta.url),'utf8')
  const api=read('../src/services/nisrinAdminApi.ts')
  const panel=read('../src/pages/AdminProductsPanel.tsx')
  const preview=read('../src/pages/AdminPrivateProductImage.tsx')
  const correction=read('../src/pages/AdminCorrectVariant.tsx')
  assert.ok(api.includes('expectedLabel: input.expectedLabel'))
  assert.ok(api.includes('validCorrectionReceipt(result, id, input)'))
  assert.ok(api.includes('getOrderCsrfToken(signal)'))
  assert.ok(api.includes('/admin/products/${id}/image'))
  assert.ok(api.includes("cache: 'no-store', redirect: 'error', signal"))
  assert.ok(preview.includes('URL.revokeObjectURL'))
  assert.ok(preview.includes('pending.current?.abort()'))
  assert.ok(panel.includes('<AdminPrivateProductImage'))
  assert.ok(panel.includes('<AdminCorrectVariant'))
  assert.ok(correction.includes('await onRefresh()'))
  assert.ok(correction.includes('setBlocked(true)'))
  assert.equal(JSON.parse(read('../vercel.json')).git.deploymentEnabled['review/nisrin-admin-media-variant-20261218'],false)
})
