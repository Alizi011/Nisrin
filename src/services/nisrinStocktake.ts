export type NisrinLotSnapshot = { onHand: number; reserved: number; availableQty: number; movementId: number }
export type NisrinInventoryLot = {
  lotId: number; variantId: number; lotNumber: string; warehouseName: string
  expiryDate: string | null; expired: boolean; snapshot: NisrinLotSnapshot | null
  initialCountAllowed?: boolean
}

export function validLotSnapshot(value: unknown): value is NisrinLotSnapshot {
  if (!value || typeof value !== 'object') return false
  const s = value as NisrinLotSnapshot
  return Number.isSafeInteger(s.movementId) && s.movementId > 0 &&
    Number.isSafeInteger(s.onHand) && s.onHand >= 0 && s.onHand <= 1000000 &&
    Number.isSafeInteger(s.reserved) && s.reserved >= 0 && s.reserved <= s.onHand &&
    Number.isSafeInteger(s.availableQty) && s.availableQty === s.onHand - s.reserved
}

// Missing flag is supported for older backends, but can never enable first count.
export function validInitialCountHint(lot: NisrinInventoryLot): boolean {
  return (lot.initialCountAllowed === undefined || typeof lot.initialCountAllowed === 'boolean') &&
    (lot.initialCountAllowed !== true || (lot.snapshot === null && lot.expired === false))
}

export function minimumPhysicalCount(lot: NisrinInventoryLot | undefined): number | null {
  if (!lot || lot.expired !== false || !validInitialCountHint(lot)) return null
  if (validLotSnapshot(lot.snapshot)) return lot.snapshot.reserved
  return lot.snapshot === null && lot.initialCountAllowed === true ? 1 : null
}

export function validCountReceipt(lot: NisrinInventoryLot, countedQuantity: number, value: unknown): value is {
  lotId: number; changed: boolean; snapshot: NisrinLotSnapshot
} {
  if (!value || typeof value !== 'object') return false
  const minimum = minimumPhysicalCount(lot)
  if (minimum === null || !Number.isSafeInteger(countedQuantity) ||
      countedQuantity < minimum || countedQuantity > 1000000) return false
  const r = value as { lotId: number; changed: boolean; snapshot: NisrinLotSnapshot }
  if (r.lotId !== lot.lotId || !validLotSnapshot(r.snapshot) || r.snapshot.onHand !== countedQuantity) return false
  const s = lot.snapshot
  if (s === null) return r.changed === true && r.snapshot.reserved === 0
  return r.changed === (countedQuantity !== s.onHand) &&
    (r.changed ? r.snapshot.movementId > s.movementId : r.snapshot.movementId === s.movementId)
}
