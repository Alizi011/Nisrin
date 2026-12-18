import { useState, type FormEvent } from 'react'
import { correctDraftVariant, type NisrinAdminProduct } from '@/services/nisrinAdminApi'
import { validVariantCorrection, type VariantCorrection } from '@/services/nisrinPrivateCatalog'

export default function AdminCorrectVariant({ productId, variant, onRefresh }: {
  productId: number
  variant: NisrinAdminProduct['variants'][number]
  onRefresh: () => Promise<void>
}) {
  const [label, setLabel] = useState(variant.label)
  const [price, setPrice] = useState(String(variant.priceOre))
  const [busy, setBusy] = useState(false)
  const [blocked, setBlocked] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  if (variant.isActive !== false) return null

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy || blocked) return
    const input: VariantCorrection = { sku: variant.sku, expectedLabel: variant.label,
      expectedPriceOre: variant.priceOre, label: label.trim(), priceOre: Number(price) }
    setError('')
    setMessage('')
    if (!/^[0-9]+$/.test(price) || !validVariantCorrection(input)) {
      setError('Oppgi variantnavn (maks 100 byte) og heltallspris i øre.')
      return
    }
    setBusy(true)
    let confirmed = false
    try {
      await correctDraftVariant(productId, input)
      confirmed = true
      setMessage('Serveren bekreftet variantendringen. SKU, lagerkobling og godkjenningsstatus beholdes.')
    } catch {
      setError('Endringen ble ikke bekreftet. Varianten kan ha blitt endret av en annen administrator.')
    }
    try {
      await onRefresh()
      if (!confirmed) setError('Endringen ble ikke bekreftet. Produktlisten er hentet på nytt; kontroller verdiene før nytt forsøk.')
      setLabel(variant.label)
      setPrice(String(variant.priceOre))
    } catch {
      setBlocked(true)
      setError(confirmed ? 'Lagret, men oppdatering av listen feilet. Last siden på nytt før ny endring.'
        : 'Uavklart resultat. Last siden på nytt før ny endring.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <details className="mt-1 rounded border border-[#e8dfd4] p-2">
      <summary className="cursor-pointer text-xs">Korriger inaktiv variant</summary>
      <form onSubmit={submit} className="mt-2 space-y-2">
        <p className="text-xs">SKU beholdes: {variant.sku}</p>
        <label className="block text-xs">Variantnavn
          <input required maxLength={100} value={label} disabled={busy || blocked}
            onChange={e => setLabel(e.target.value)} className="block w-full rounded border p-1" />
        </label>
        <label className="block text-xs">Pris i øre (NOK)
          <input type="number" min={1} max={100000000} step={1} required value={price}
            disabled={busy || blocked} onChange={e => setPrice(e.target.value)}
            className="block w-full rounded border p-1" />
        </label>
        <button type="submit" disabled={busy || blocked}
          className="rounded border px-2 py-1 text-xs disabled:opacity-50">
          {busy ? 'Lagrer …' : 'Lagre korrigering'}
        </button>
      </form>
      {message && <p role="status" className="text-xs">{message}</p>}
      {error && <p role="alert" className="text-xs text-red-900">{error}</p>}
    </details>
  )
}
