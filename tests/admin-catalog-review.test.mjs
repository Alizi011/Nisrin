import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { isCategoryId, parseCategories, isCategoryReceipt, parseCatalogReview } from '../src/services/nisrinCatalogReview.ts'

test('category IDs preserve full unsigned bigint, not JS numbers', () => {
  assert.equal(isCategoryId('18446744073709551615'), true)
  for (const x of [0, 1, '0', '01', '-1', '18446744073709551616', '1e3', null]) assert.equal(isCategoryId(x), false)
  assert.deepEqual(parseCategories({categories:[{id:'18446744073709551615',label:'Oljer'}]}), [{id:'18446744073709551615',label:'Oljer'}])
  assert.equal(parseCategories({categories:[{id:'1',label:'A'},{id:'1',label:'B'}]}), null)
})
test('only exact category write confirmation is accepted', () => {
  assert.equal(isCategoryReceipt({id:2,categoryId:'1',changed:true},2,null,'1'),true)
  assert.equal(isCategoryReceipt({id:2,categoryId:null,changed:true},2,'1',null),true)
  for (const x of [{id:3,categoryId:'1',changed:true},{id:2,categoryId:1,changed:true},{id:2,categoryId:'1',changed:false},{}]) {
    assert.equal(isCategoryReceipt(x,2,null,'1'),false)
  }
})
const variant = {sku:'SKU',label:'30ml',priceOre:25000,isActive:false,stockIssue:'unknown',availableQty:null,issues:['inactive_variant','unknown']}
const report = {productId:2,status:'draft',complianceStatus:'pending',missingFields:['managed_image'],managedImageAvailable:false,
  publicationAuthorized:false,manualComplianceReviewRequired:true,variants:[variant]}
test('review rejects wrong product, publication claims, unknown stock numbers and duplicate SKU', () => {
  assert.deepEqual(parseCatalogReview(report,2),report)
  for (const x of [{...report,productId:3},{...report,publicationAuthorized:true},{...report,manualComplianceReviewRequired:false},
    {...report,variants:[{...variant,availableQty:5}]},{...report,variants:[variant,variant]},
    {...report,variants:[{...variant,stockIssue:'verified',availableQty:-1}]}]) assert.equal(parseCatalogReview(x,2),null)
  assert.equal(parseCatalogReview({...report,variants:[{...variant,stockIssue:'verified',availableQty:0}]},2).variants[0].availableQty,0)
})
test('review and category use existing credentialed API, CSRF, no deployment', () => {
  const api=readFileSync(new URL('../src/services/nisrinAdminApi.ts',import.meta.url),'utf8')
  const page=readFileSync(new URL('../src/pages/AdminProductsPanel.tsx',import.meta.url),'utf8')
  const panel=readFileSync(new URL('../src/pages/AdminCatalogReview.tsx',import.meta.url),'utf8')
  assert.ok(api.includes('expectedCategoryId: expected'))
  assert.ok(api.includes('parseCatalogReview(await request<unknown>'))
  assert.ok(page.includes('<AdminCatalogReview'))
  assert.ok(panel.includes('Manuell produktgodkjenning er alltid påkrevd'))
  const config=JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8'))
  assert.equal(config.git.deploymentEnabled['review/nisrin-admin-catalog-integration-20261217'],false)
})
