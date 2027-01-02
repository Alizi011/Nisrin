// Actual inventory ledger, not legacy mirror drafts or payment evidence.
export type LedgerReservation = {
  reservationId: string
  orderItemId: string | null
  lotId: string
  variantId: string
  sku: string
  lotNumber: string
  warehouseCode: string
  quantity: number
  status: 'held' | 'released' | 'fulfilled'
  expiresAtDatabaseTime: string | null
  deadlineStatus: 'current' | 'overdue' | 'missing' | 'not_applicable'
}
export type LedgerReservationPage = {
  reservations: LedgerReservation[]
  nextAfterId: string | null
}

function id(value: unknown): value is string {
  return typeof value === 'string' && /^[1-9][0-9]{0,19}$/.test(value) &&
    BigInt(value) <= 18446744073709551615n
}
export function validReservationCursor(value: unknown): value is string {
  return id(value) && BigInt(value) <= 9223372036854775807n
}
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
function label(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= 1024
}
function databaseTime(value: unknown): value is string {
  return typeof value === 'string' &&
    /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d{1,6})?$/.test(value)
}

export function parseLedgerReservations(value: unknown, afterId?: string, orderItemId?: string): LedgerReservationPage {
  const invalid = () => new Error('Ugyldig reservasjonsoversikt fra NISRIN.')
  if ((afterId !== undefined && !validReservationCursor(afterId)) ||
      (orderItemId !== undefined && !validReservationCursor(orderItemId))) throw invalid()
  if (!record(value) || !Array.isArray(value.reservations) || value.reservations.length > 100) throw invalid()
  let previous = BigInt(afterId ?? '0')
  const reservations: LedgerReservation[] = value.reservations.map((row: unknown) => {
    if (!record(row) || !validReservationCursor(row.reservationId) ||
        (row.orderItemId !== null && !id(row.orderItemId)) || !id(row.lotId) ||
        !id(row.variantId) || !label(row.sku) || !label(row.lotNumber) ||
        !label(row.warehouseCode) || typeof row.quantity !== 'number' ||
        !Number.isSafeInteger(row.quantity) || row.quantity < 1 ||
        (row.status !== 'held' && row.status !== 'released' && row.status !== 'fulfilled') ||
        (row.deadlineStatus !== 'current' && row.deadlineStatus !== 'overdue' && row.deadlineStatus !== 'missing' && row.deadlineStatus !== 'not_applicable') ||
        BigInt(row.reservationId) <= previous) throw invalid()
    // Default view must contain only held rows. History must match the exact
    // requested item; never silently accept unrelated or misleading results.
    if (orderItemId === undefined ? row.status !== 'held' : row.orderItemId !== orderItemId) throw invalid()
    if (row.status === 'held') {
      if (row.deadlineStatus === 'not_applicable' ||
          (row.deadlineStatus === 'missing' ? row.expiresAtDatabaseTime !== null : !databaseTime(row.expiresAtDatabaseTime))) throw invalid()
    } else if (row.deadlineStatus !== 'not_applicable' ||
               (row.expiresAtDatabaseTime !== null && !databaseTime(row.expiresAtDatabaseTime))) throw invalid()
    previous = BigInt(row.reservationId)
    return {
      reservationId: row.reservationId, orderItemId: row.orderItemId,
      lotId: row.lotId, variantId: row.variantId, sku: row.sku,
      lotNumber: row.lotNumber, warehouseCode: row.warehouseCode, quantity: row.quantity,
      status: row.status, expiresAtDatabaseTime: row.expiresAtDatabaseTime as string | null,
      deadlineStatus: row.deadlineStatus,
    }
  })
  const next = value.nextAfterId
  if (next !== null && (!validReservationCursor(next) || reservations.length !== 100 ||
      next !== reservations[reservations.length - 1].reservationId)) throw invalid()
  return { reservations, nextAfterId: next }
}
