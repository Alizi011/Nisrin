import { useEffect, useState } from 'react'
import { getLedgerReservations } from '@/services/nisrinAdminApi'
import { validReservationCursor, type LedgerReservationPage, type LedgerReservation } from '@/services/nisrinLedgerReservations'

const deadlines: Record<LedgerReservation['deadlineStatus'], string> = {
  current: 'Frist ikke passert',
  overdue: 'Frist passert – fortsatt reservert',
  missing: 'Mangler frist – fortsatt reservert',
  not_applicable: 'Ikke aktiv reservasjon',
}
const states: Record<LedgerReservation['status'], string> = {
  held: 'Reservert', released: 'Frigitt', fulfilled: 'Salgsuttak registrert',
}

/** Read-only staff view of actual held ledger rows; never an order or payment view. */
export default function AdminLedgerReservations() {
  const [afterId, setAfterId] = useState<string | undefined>()
  const [itemInput, setItemInput] = useState('')
  const [orderItemId, setOrderItemId] = useState<string | undefined>()
  const [revision, setRevision] = useState(0)
  const [page, setPage] = useState<LedgerReservationPage | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    const controller = new AbortController()
    getLedgerReservations(afterId, controller.signal, orderItemId)
      .then(result => { if (active) setPage(result) })
      .catch((cause: unknown) => {
        if (active) {
          setPage(null)
          setError(cause instanceof Error ? cause.message : 'Kunne ikke hente lagerreservasjoner.')
        }
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false; controller.abort() }
  }, [afterId, revision, orderItemId])

  function load(cursor?: string, item: string | null | undefined = orderItemId) {
    if (loading) return
    setPage(null)
    setError('')
    setLoading(true)
    setAfterId(cursor)
    setOrderItemId(item ?? undefined)
    setRevision(v => v + 1)
  }

  return (
    <section className="space-y-3 text-sm" aria-label="Faktiske lagerreservasjoner">
      <h4 className="font-semibold">Faktiske lagerreservasjoner</h4>
      <p>Viser holdte varepartier fra den eksisterende lagerjournalen. Søk på en bestemt ordrelinje for å se dens registrerte reservasjoner, også frigjorte og salgsuttak. Dette viser lagerstatus, ikke betaling eller ordrestatus. Også passerte frister teller som reservert.</p>
      <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
        event.preventDefault()
        if (validReservationCursor(itemInput.trim())) load(undefined, itemInput.trim())
      }}>
        <label className="block">
          <span className="block">Ordrelinje-ID (ikke ordrenummer)</span>
          <input className="rounded border px-3 py-2" value={itemInput} inputMode="numeric" maxLength={19}
            onChange={event => setItemInput(event.target.value)} />
        </label>
        <button type="submit" disabled={loading || !validReservationCursor(itemInput.trim())} className="rounded border px-3 py-2 disabled:opacity-50">Vis historikk</button>
        {orderItemId !== undefined && <button type="button" disabled={loading} onClick={() => {
          setItemInput('')
          load(undefined, null)
        }} className="rounded border px-3 py-2 disabled:opacity-50">Alle aktive reservasjoner</button>}
      </form>
      {orderItemId !== undefined && <p className="font-medium">Lagerhistorikk for ordrelinje #{orderItemId}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={loading} onClick={() => load(afterId)} className="rounded border px-3 py-2 disabled:opacity-50">Oppdater siden</button>
        {afterId !== undefined && <button type="button" disabled={loading} onClick={() => load()} className="rounded border px-3 py-2 disabled:opacity-50">Første side</button>}
      </div>
      {loading ? <p role="status">Henter reservasjoner …</p> : error ?
        <p role="alert" className="rounded border border-red-300 bg-red-50 p-3 text-red-900">{error} Lagerstatus er ikke bekreftet.</p> :
        page && (page.reservations.length === 0 ? <p>{orderItemId === undefined ? 'Ingen holdte reservasjoner på denne siden.' : 'Ingen registrerte reservasjoner på denne siden. Dette bekrefter ikke om ordrelinjen finnes.'}</p> :
          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] border-collapse text-left">
              <thead><tr className="border-b">
                <th scope="col" className="p-2">Reservasjon / ordrelinje</th>
                <th scope="col" className="p-2">SKU / variant</th>
                <th scope="col" className="p-2">Lager / parti</th>
                <th scope="col" className="p-2">Antall / lagerstatus</th>
                <th scope="col" className="p-2">Frist (databasetid)</th>
              </tr></thead>
              <tbody>{page.reservations.map(row => <tr key={row.reservationId} className="border-b align-top">
                <td className="p-2">#{row.reservationId}<p>Ordrelinje: {row.orderItemId ?? 'Ikke koblet'}</p></td>
                <td className="p-2">{row.sku}<p>Variant #{row.variantId}</p></td>
                <td className="p-2">{row.warehouseCode}<p>{row.lotNumber} (#{row.lotId})</p></td>
                <td className="p-2">{row.quantity}<p>{states[row.status]}</p></td>
                <td className="p-2">{deadlines[row.deadlineStatus]}<p>{row.expiresAtDatabaseTime ?? 'Ingen frist'}</p></td>
              </tr>)}</tbody>
            </table>
          </div>)}
      {!loading && page?.nextAfterId && <button type="button" onClick={() => load(page.nextAfterId ?? undefined)} className="rounded border px-3 py-2">Neste side</button>}
      <p className="text-xs text-[#6d6255]">Oversikten er sidevis og kan endres mellom oppslag. Ingen frigjøring, ordreendring eller betaling er tilgjengelig her.</p>
    </section>
  )
}
