import { useState } from 'react'
import { getAdminCategories, getAdminCatalogReview, setAdminDraftCategory, type NisrinAdminProduct } from '@/services/nisrinAdminApi'
import { isCategoryId, type Category, type CatalogReview } from '@/services/nisrinCatalogReview'

const labels: Record<string, string> = {
  name: 'Navn', description: 'Beskrivelse', ingredients: 'Ingredienser',
  usage_instructions: 'Bruksanvisning', category: 'Kategori', managed_image: 'Lagret produktbilde',
  variants: 'Varianter', invalid_price: 'Ugyldig pris', inactive_variant: 'Inaktiv variant',
  unknown: 'Ukjent lager', expired_only: 'Kun utløpt lager', reconciliation_required: 'Lager må avstemmes',
  no_available_stock: 'Ingen tilgjengelige varer',
}
const label = (code: string) => Object.hasOwn(labels, code) ? labels[code] : code
const money = new Intl.NumberFormat('nb-NO', { style: 'currency', currency: 'NOK' })

export default function AdminCatalogReview({ product, onRefresh }: {
  product: NisrinAdminProduct; onRefresh: () => Promise<void>
}) {
  const [categories, setCategories] = useState<Category[] | null>(null)
  const [expected, setExpected] = useState<string | null>(null)
  const [selected, setSelected] = useState('')
  const [review, setReview] = useState<CatalogReview | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const canEdit = product.status === 'draft' && product.complianceStatus !== 'approved' &&
    (product.categoryId === null || isCategoryId(product.categoryId))
  const run = async (work: () => Promise<void>) => {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try { await work() } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Serveroperasjonen ble ikke bekreftet.')
    } finally { setBusy(false) }
  }
  const loadCategories = () => run(async () => {
    setCategories(null)
    if (!canEdit || product.categoryId === undefined) throw new Error('Oppdater API og produktliste først.')
    const options = await getAdminCategories()
    if (product.categoryId !== null && !options.some(c => c.id === product.categoryId)) {
      throw new Error('Gjeldende kategori finnes ikke i serverlisten. Oppdater produktlisten.')
    }
    setExpected(product.categoryId)
    setSelected(product.categoryId ?? '')
    setCategories(options)
  })
  const save = () => run(async () => {
    const target = selected || null
    if (!canEdit || !categories || expected !== product.categoryId ||
        (target !== null && !categories.some(c => c.id === target))) {
      setCategories(null)
      throw new Error('Kategoriutvalget er utdatert. Hent kategorier på nytt.')
    }
    setCategories(null)
    setReview(null)
    try {
      await setAdminDraftCategory(product.id, expected, target)
    } catch (cause) {
      try { await onRefresh() } catch { /* Do not retry writes. */ }
      throw cause
    }
    setNotice('Serveren bekreftet kategoriendringen. Produktet er ikke publisert.')
    try { await onRefresh() } catch { setError('Kategori lagret, men produktlisten kunne ikke oppdateres. Last siden på nytt.') }
  })
  const inspect = () => run(async () => {
    setReview(null)
    setReview(await getAdminCatalogReview(product.id))
  })
  return <div className="mt-3 space-y-2 text-xs">
    {canEdit && <button type="button" disabled={busy} onClick={() => void loadCategories()} className="rounded border px-2 py-1">
      Velg kategori
    </button>}
    {categories && canEdit && <div className="space-y-2">
      <label className="block">Eksisterende kategori
        <select value={selected} onChange={e => setSelected(e.target.value)} disabled={busy} className="ml-1 rounded border p-1">
          <option value="">Ingen kategori</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.label}</option>)}
        </select>
      </label>
      <button type="button" disabled={busy || expected !== product.categoryId || selected === (expected ?? '')}
        onClick={() => void save()} className="rounded border px-2 py-1">Lagre kategori</button>
    </div>}
    <button type="button" disabled={busy} onClick={() => void inspect()} className="block rounded border px-2 py-1">
      {busy ? 'Arbeider …' : 'Kontroller produkt og lager'}
    </button>
    {error && <p role="alert" className="text-red-800">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    {review && <div className="space-y-2 rounded border p-2">
      <p><strong>Privat kontroll – ikke godkjenning</strong></p>
      <p>Produktstatus: {review.status} · Dokumentasjon: {review.complianceStatus}</p>
      <p>Kontrollert bilde: {review.managedImageAvailable ? 'Finnes' : 'Mangler'}</p>
      <p>{review.missingFields.length ? 'Mangler: ' + review.missingFields.map(label).join(', ') : 'Ingen manglende felt i denne tekniske kontrollen.'}</p>
      {review.variants.map(v => <div key={v.sku} className="border-t pt-1">
        <strong>{v.label} ({v.sku})</strong> · {money.format(v.priceOre / 100)}<br />
        Tilgjengelig: {v.availableQty === null ? 'Ikke verifisert' : v.availableQty}
        {v.issues.length > 0 && <p>{v.issues.map(label).join(', ')}</p>}
      </div>)}
      <p>Øyeblikksbilde, ikke lagerreservasjon. Manuell produktgodkjenning er alltid påkrevd.</p>
      <button type="button" onClick={() => setReview(null)} className="underline">Lukk kontroll</button>
    </div>}
  </div>
}
