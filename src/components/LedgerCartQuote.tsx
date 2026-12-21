import { useState } from 'react'
import type { CartItem } from '@/store/ShopContext'
import type { Product } from '@/data/products'
import { formatPrice } from '@/data/products'
import { checkoutLines } from '@/services/nisrinCheckoutDraft'
import { fetchLedgerCartQuote } from '@/services/nisrinLedgerCartQuote'
import type { LedgerCartQuote as Quote } from '@/services/nisrinLedgerCartQuote'

export default function LedgerCartQuote({ cart, products }: { cart: CartItem[]; products: Product[] }) {
  const [email, setEmail] = useState('')
  const [postalCode, setPostalCode] = useState('')
  const [pending, setPending] = useState(false)
  const [quote, setQuote] = useState<Quote | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function checkCart() {
    if (pending) return
    setPending(true)
    setQuote(null)
    setError(null)
    try {
      setQuote(await fetchLedgerCartQuote(email, checkoutLines(cart, products), undefined, postalCode || undefined))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Priskontroll mislyktes.')
    } finally {
      setPending(false)
    }
  }

  return (
    <section className="mt-6 border border-ink/20 p-5">
      <p className="font-semibold">Utviklertest: kontroller reell pris og lager</p>
      <p className="mt-2 text-sm">Serveren kontrollerer tilgjengelighet og varepris nå. Ingen varer reserveres og ingen bestilling opprettes.</p>
      <form onSubmit={event => { event.preventDefault(); void checkCart() }} className="mt-4 space-y-3">
        <label htmlFor="nisrin-ledger-quote-email" className="block text-sm">E-post for innlogget kunde</label>
        <input id="nisrin-ledger-quote-email" type="email" required maxLength={254} autoComplete="email"
          value={email} disabled={pending} onChange={event => { setEmail(event.target.value); setQuote(null); setError(null) }}
          className="w-full border border-ink/30 bg-white px-3 py-2" />
        <label htmlFor="nisrin-ledger-postal-code" className="block text-sm">Norsk postnummer (valgfritt for fraktestimat)</label>
        <input id="nisrin-ledger-postal-code" type="text" inputMode="numeric" autoComplete="postal-code"
          pattern="[0-9]{4}" maxLength={4} value={postalCode} disabled={pending}
          onChange={event => { setPostalCode(event.target.value); setQuote(null); setError(null) }}
          className="w-full border border-ink/30 bg-white px-3 py-2" />
        <button type="submit" disabled={pending || cart.length === 0}
          className="w-full bg-espresso px-4 py-3 text-sm text-ivory disabled:opacity-40">
          {pending ? 'Kontakter server …' : postalCode ? 'Kontroller pris, lager og frakt' : 'Kontroller pris og lager'}
        </button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-rust">{error}</p>}
      {quote && <div role="status" className="mt-4 space-y-2 text-sm">
        {quote.lines.map(line => <p key={line.sku}>{line.sku} × {line.quantity}: {formatPrice(line.lineTotalOre / 100)}</p>)}
        <p className="font-semibold">Kontrollert varesum: {formatPrice(quote.subtotalOre / 100)}</p>
        {quote.shipping ? <>
          <p>Fraktestimat til {quote.shipping.postalCode}: {formatPrice(quote.shipping.shippingOre / 100)}</p>
          <p className="font-semibold">Foreløpig total: {formatPrice(quote.shipping.estimatedTotalOre / 100)}</p>
        </> : <p>Frakt er ikke beregnet.</p>}
        <p>Pris, frakt og lager kan endres. Ingen reservasjon, betaling, bindende total eller bekreftet ordre.</p>
      </div>}
    </section>
  )
}
