import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

import { minimumPhysicalCount, validInitialCountHint, validCountReceipt } from '../src/services/nisrinStocktake.ts'

const api = readFileSync(new URL('../src/services/nisrinAdminApi.ts', import.meta.url), 'utf8')
const view = readFileSync(new URL('../src/pages/AdminInventoryPanel.tsx', import.meta.url), 'utf8')

test('staff inventory loads the actual ledger API and validates stock balances', () => {
  assert.match(api, /request<\{ variants: NisrinInventoryVariant\[\] \}>\('\/admin\/inventory'\)/)
  assert.match(api, /entry\.stockIssue === 'verified'/)
  assert.match(api, /entry\.availableQty === entry\.onHand - entry\.reserved/)
  assert.match(api, /entry\.reserved <= entry\.onHand/)
  assert.match(api, /entry\.availableQty === null/)
  assert.match(api, /reconciliation_required/)
})

test('admin view exposes unknown, expired and reconciliation issues without false stock', () => {
  assert.match(view, /getAdminInventory\(\)/)
  assert.match(view, /Ukjent/)
  assert.match(view, /utløpte varepartier/)
  assert.match(view, /Avvik – må avstemmes/)
  assert.match(view, /entry\.stockConfigured \? entry\.availableQty : 'Ukjent'/)
})

test('unavailable inventory mirror cannot be written from frontend', () => {
  assert.doesNotMatch(api, /export async function setInventoryOnHand/)
  assert.doesNotMatch(view, /setInventoryOnHand/)
  assert.doesNotMatch(view, /Registrer opptelling/)
  assert.doesNotMatch(view, /Lagre reell lageropptelling/)
})

test('new physical lot receipts use real warehouse choices and CSRF, never the mirror', () => {
  assert.match(api, /'\/admin\/inventory\/warehouses'/)
  assert.match(api, /'\/admin\/inventory\/receipts'/)
  const receipt = api.slice(api.indexOf('export async function receiveInventoryLot'), api.indexOf('export async function getAdminOrderDrafts'))
  assert.match(receipt, /'X-CSRF-Token': csrfToken/)
  assert.match(receipt, /result\.receivedQuantity !== input\.quantity/)
  assert.match(view, /warehouses\.length === 0/)
  assert.match(view, /await receiveInventoryLot/)
  assert.match(view, /submitting\.current/)
  assert.match(view, /cause\.status === 409/)
  assert.match(view, /Kontroller journalen før nytt forsøk/)
})

test('actual warehouse registration uses existing API and waits for verified server identity', () => {
  const create = api.slice(api.indexOf('export async function createInventoryWarehouse'), api.indexOf('export async function receiveInventoryLot'))
  assert.match(create, /'\/admin\/inventory\/warehouses'/)
  assert.match(create, /method: 'POST'/)
  assert.match(create, /'X-CSRF-Token': csrfToken/)
  assert.match(create, /warehouse\.code !== input\.code/)
  assert.match(create, /warehouse\.name !== input\.name/)
  assert.match(view, /await createInventoryWarehouse/)
  assert.match(view, /!warehouseConfirmed/)
  assert.match(view, /setWarehouseId\(String\(saved\.id\)\)/)
  assert.match(view, /Kontroller lagerstedslisten før nytt forsøk/)
})


test('actual physical count uses revision and server-authoritative held quantity, no mirror', () => {
  const adjust = api.slice(api.indexOf('export async function adjustInventoryLot'))
  assert.match(api, /'\/admin\/inventory\/lots\/' \+ variantId/)
  assert.match(adjust, /'\/admin\/inventory\/adjustments'/)
  assert.match(adjust, /expectedMovementId: s === null \? null : s\.movementId/)
  assert.match(adjust, /expectedOnHand: s === null \? null : s\.onHand/)
  assert.match(adjust, /countedQuantity < minimum/)
  assert.match(adjust, /'X-CSRF-Token': csrfToken/)
  assert.match(adjust, /validCountReceipt\(lot, countedQuantity, result\)/)
  assert.match(view, /countAttestation !== attestationKey/)
  assert.match(view, /await adjustInventoryLot/)
  assert.match(view, /minimumPhysicalCount\(l\) === null/)
  assert.match(view, /setCountAttestation\(''\)/)
  assert.match(view, /setRefresh\(previous => previous \+ 1\)/)
})

const initialLot = { lotId: 12, variantId: 3, lotNumber: 'REAL-LOT', warehouseName: 'Oslo',
  expiryDate: null, expired: false, snapshot: null, initialCountAllowed: true }
const counted = { onHand: 4, reserved: 0, availableQty: 4, movementId: 99 }
test('first count is only enabled by an explicit non-expired history-free hint', () => {
  assert.equal(minimumPhysicalCount(initialLot), 1)
  for (const change of [{ initialCountAllowed: undefined }, { initialCountAllowed: false },
    { initialCountAllowed: 'true' }, { expired: true }, { snapshot: counted }]) {
    assert.equal(minimumPhysicalCount({...initialLot,...change}), null)
  }
  assert.equal(validInitialCountHint({...initialLot, snapshot: counted}), false)
  assert.equal(minimumPhysicalCount({...initialLot, snapshot: {...counted,reserved:2,availableQty:2},
    initialCountAllowed: false}), 2)
})
test('first count accepts only a positive audited server receipt with no holds', () => {
  const receipt = { lotId: 12, changed: true, snapshot: counted }
  assert.equal(validCountReceipt(initialLot,4,receipt),true)
  for (const invalid of [null, {...receipt,lotId:13}, {...receipt,changed:false},
    {...receipt,snapshot:{...counted,reserved:1,availableQty:3}},
    {...receipt,snapshot:{...counted,movementId:0}}, {...receipt,snapshot:{...counted,onHand:5}}]) {
    assert.equal(validCountReceipt(initialLot,4,invalid),false)
  }
  assert.equal(validCountReceipt(initialLot,0,receipt),false)
  assert.equal(validCountReceipt({...initialLot,initialCountAllowed:false},4,receipt),false)
})
test('existing stocktake retains revision, held quantity and no-op validation', () => {
  const lot = {...initialLot,initialCountAllowed:false,snapshot:{...counted,reserved:2,availableQty:2}}
  assert.equal(validCountReceipt(lot,4,{lotId:12,changed:false,snapshot:lot.snapshot}),true)
  const changed = {lotId:12,changed:true,snapshot:{onHand:3,reserved:2,availableQty:1,movementId:100}}
  assert.equal(validCountReceipt(lot,3,changed),true)
  assert.equal(validCountReceipt(lot,3,{...changed,snapshot:{...changed.snapshot,movementId:99}}),false)
  assert.equal(validCountReceipt(lot,1,changed),false)
})
test('first count uses the same protected endpoint and explicit confirmation', () => {
  assert.match(api,/validInitialCountHint\(l\)/)
  assert.match(view,/firstCount \? 'initial'/)
  assert.match(view,/min=\{minimum\}/)
  assert.match(view,/Jeg bekrefter første fysiske opptelling/)
  assert.equal(JSON.parse(readFileSync(new URL('../vercel.json',import.meta.url),'utf8')).git.deploymentEnabled['review/nisrin-first-count-admin-20261228'],false)
})
