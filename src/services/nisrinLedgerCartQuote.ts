type Line = { sku: string; quantity: number }
type PricedLine = Line & { unitPriceOre: number; lineTotalOre: number }
export type LedgerCartQuote = {
  quoteOnly: true
  reserved: false
  currency: 'NOK'
  subtotalOre: number
  lines: PricedLine[]
  paid: false
  orderConfirmed: false
  paymentAvailable: false
}
function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
export function parseLedgerCartQuote(value: unknown, expected: Line[]): LedgerCartQuote {
  const invalid = () => new Error('Serveren returnerte ikke en gyldig priskontroll.')
  if (!record(value) || value.quoteOnly !== true || value.reserved !== false ||
      value.paid !== false || value.orderConfirmed !== false || value.paymentAvailable !== false ||
      value.currency !== 'NOK' || !Array.isArray(value.lines) ||
      value.lines.length !== expected.length || expected.length < 1 ||
      !Number.isSafeInteger(value.subtotalOre) ||
      (value.subtotalOre as number) < 1 || (value.subtotalOre as number) > 100000000) throw invalid()
  const remaining = new Map(expected.map(line => [line.sku, line.quantity]))
  if (remaining.size !== expected.length) throw invalid()
  let sum = 0
  const lines: PricedLine[] = []
  for (const line of value.lines as unknown[]) {
    if (!record(line) || typeof line.sku !== 'string' ||
        !Number.isSafeInteger(line.quantity) || (line.quantity as number) < 1 ||
        (line.quantity as number) > 10 || remaining.get(line.sku) !== line.quantity ||
        !Number.isSafeInteger(line.unitPriceOre) || (line.unitPriceOre as number) < 1 ||
        (line.unitPriceOre as number) > 100000000 ||
        !Number.isSafeInteger(line.lineTotalOre) ||
        line.lineTotalOre !== (line.quantity as number) * (line.unitPriceOre as number)) throw invalid()
    remaining.delete(line.sku)
    sum += line.lineTotalOre as number
    lines.push({ sku: line.sku, quantity: line.quantity as number,
      unitPriceOre: line.unitPriceOre as number, lineTotalOre: line.lineTotalOre as number })
  }
  if (remaining.size || sum !== value.subtotalOre) throw invalid()
  return { quoteOnly: true, reserved: false, currency: 'NOK', subtotalOre: sum, lines,
    paid: false, orderConfirmed: false, paymentAvailable: false }
}

export async function fetchLedgerCartQuote(email: string, lines: Line[], signal?: AbortSignal): Promise<LedgerCartQuote> {
  if (!import.meta.env.DEV || import.meta.env.VITE_NISRIN_ENABLE_DRAFT_CHECKOUT !== 'true') {
    throw new Error('Priskontroll er ikke aktivert.')
  }
  const api = (import.meta.env.VITE_NISRIN_API_URL || 'https://api.nisrin.no').replace(/\/+$/, '')
  const { getOrderCsrfToken } = await import('./nisrinAdminApi')
  const csrfToken = await getOrderCsrfToken(signal)
  const response = await fetch(api + '/order-drafts/quote', {
    method: 'POST', credentials: 'include', cache: 'no-store',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-CSRF-Token': csrfToken },
    body: JSON.stringify({ email: email.trim().toLowerCase(), items: lines, requestKey: crypto.randomUUID() }),
    signal,
  })
  if (!response.ok) {
    if (response.status === 409) throw new Error('Varer eller pris kan ikke bekreftes. Oppdater katalogen.')
    if (response.status === 401 || response.status === 403) throw new Error('Logg inn som e-postverifisert kunde.')
    throw new Error('Serverens priskontroll er utilgjengelig.')
  }
  return parseLedgerCartQuote(await response.json(), lines)
}
