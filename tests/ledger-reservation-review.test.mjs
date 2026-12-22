import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { parseLedgerReservations, validReservationCursor } from '../src/services/nisrinLedgerReservations.ts'

const row = {
  reservationId:'9007199254740993', orderItemId:'18446744073709551615',
  lotId:'8', variantId:'9', sku:'ARG-30', lotNumber:'LOT-1', warehouseCode:'OSLO',
  quantity:2, status:'held', expiresAtDatabaseTime:'2026-12-22 01:02:03', deadlineStatus:'overdue',
}
const page = reservations => ({ reservations, nextAfterId:null })
test('actual held rows preserve bigint references, nullable linkage and server deadline', () => {
  assert.deepEqual(parseLedgerReservations(page([row])).reservations,[row])
  const missing = {...row,orderItemId:null,expiresAtDatabaseTime:null,deadlineStatus:'missing'}
  assert.deepEqual(parseLedgerReservations(page([missing])).reservations,[missing])
  assert.deepEqual(parseLedgerReservations(page([])),page([]))
})
test('invalid rows and ambiguous status fail closed', () => {
  for (const changed of [{reservationId:9007199254740993},{reservationId:'9223372036854775808'},
    {orderItemId:'18446744073709551616'},{lotId:'0'},{sku:''},{quantity:0},{quantity:1.5},
    {status:'fulfilled'},{deadlineStatus:'missing'},{expiresAtDatabaseTime:null},{expiresAtDatabaseTime:'tomorrow'}]) {
    assert.throws(() => parseLedgerReservations(page([{...row,...changed}])))
  }
  assert.equal(validReservationCursor('9223372036854775807'),true)
  assert.equal(validReservationCursor('01'),false)
})
test('bounded increasing cursor pages reject duplicate, repeated and mismatched ids', () => {
  const rows = Array.from({length:100},(_,i)=>({...row,reservationId:String(i+2)}))
  assert.equal(parseLedgerReservations({reservations:rows,nextAfterId:'101'},'1').nextAfterId,'101')
  for (const invalid of [{reservations:rows,nextAfterId:'100'},{reservations:[row],nextAfterId:row.reservationId},
    page([row,row]),page([...rows,row]),page([rows[1],rows[0]]),{reservations:[]}]) {
    assert.throws(()=>parseLedgerReservations(invalid))
  }
  assert.throws(()=>parseLedgerReservations(page([row]),row.reservationId))
})
test('private GET uses existing session client and legacy view is explicitly opt-in', () => {
  const read = path => readFileSync(new URL(path,import.meta.url),'utf8')
  const api=read('../src/services/nisrinAdminApi.ts')
  const panel=read('../src/pages/AdminLedgerReservations.tsx')
  const orders=read('../src/pages/AdminOrderDraftsPanel.tsx')
  const gate=read('../src/pages/AdminPreview.tsx')
  assert.ok(api.includes("request<unknown>('/admin/inventory/reservations' + query, { signal, redirect: 'error' })"))
  assert.ok(panel.includes('controller.abort()'))
  assert.ok(panel.includes('deadlines[row.deadlineStatus]'))
  assert.ok(orders.includes('{showLegacy && <LegacyOrderDraftsPanel />}'))
  assert.ok(gate.includes("authenticated && canReadProducts(user) && selected === 'Bestillinger'"))
  assert.equal(JSON.parse(read('../vercel.json')).git.deploymentEnabled['review/nisrin-real-reservation-review-20261222'],false)
})
