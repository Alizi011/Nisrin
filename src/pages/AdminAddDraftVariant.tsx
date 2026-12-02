import { useState, type FormEvent } from 'react'
import { addDraftVariant } from '@/services/nisrinAdminApi'
import { isDraftVariantInput, type DraftVariantInput } from '@/services/nisrinDraftVariant'

const empty = (): DraftVariantInput => ({ sku: '', label: '', priceOre: 0 })

export default function AdminAddDraftVariant({ productId, onCreated }: {
  productId: number
  onCreated: () => Promise<void>
}) {
  const [input, setInput] = useState<DraftVariantInput>(empty)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (saving) return
    setError('')
    setMessage('')
    if (!isDraftVariantInput(input)) {
      setError('Sjekk SKU, variantnavn (maks 100 byte) og pris i øre.')
      return
    }
    setSaving(true)
    try {
      await addDraftVariant(productId, input)
      setInput(empty())
      setMessage('Serveren bekreftet ny inaktiv variant. Ingen varer eller godkjenning er registrert.')
      try {
        await onCreated()
      } catch {
        setError('Varianten er lagret, men listen kunne ikke oppdateres. Last siden på nytt før du legger til flere.')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Serveren bekreftet ikke lagring.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <details className="mt-3 rounded border border-[#e8dfd4] p-2">
      <summary className="cursor-pointer text-xs font-medium">Legg til variant</summary>
      <form onSubmit={submit} className="mt-2 space-y-2">
        <label className="block text-xs">SKU (unik)
          <input required maxLength={80} value={input.sku} disabled={saving}
            onChange={(e) => setInput((prev) => ({ ...prev, sku: e.target.value.toUpperCase() }))}
            className="block w-full rounded border p-1" />
        </label>
        <label className="block text-xs">Størrelse / variantnavn
          <input required maxLength={100} value={input.label} disabled={saving}
            onChange={(e) => setInput((prev) => ({ ...prev, label: e.target.value }))}
            className="block w-full rounded border p-1" />
        </label>
        <label className="block text-xs">Pris i øre (NOK)
          <input required type="number" min={1} max={100000000} step={1}
            value={input.priceOre || ''} disabled={saving}
            onChange={(e) => setInput((prev) => ({ ...prev, priceOre: Number(e.target.value) }))}
            className="block w-full rounded border p-1" />
        </label>
        <button type="submit" disabled={saving} className="rounded border border-[#786454] px-2 py-1 text-xs disabled:opacity-50">
          {saving ? 'Lagrer …' : 'Lagre ny inaktiv variant'}
        </button>
      </form>
      {message && <p role="status" className="mt-2 text-xs">{message}</p>}
      {error && <p role="alert" className="mt-2 text-xs text-red-900">{error}</p>}
    </details>
  )
}
