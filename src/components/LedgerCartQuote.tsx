import { useState } from 'react'
import type { CartItem } from '@/store/ShopContext'
import type { Product } from '@/data/products'
import { formatPrice } from '@/data/products'
import { checkoutLines } from '@/services/nisrinCheckoutDraft'
import { fetchLedgerCartQuote } from '@/services/nisrinLedgerCartQuote'
import type { LedgerCartQuote as Quote } from '@/services/nisrinLedgerCartQuote'

export default function LedgerCartQuote({ cart, products }: { cart: CartItem[]; products: Product[] }) {
  const [email, setEmail] = useState('')
  const [pending, setPending] = useState(false)
  const [quote, setQuote] = useState<Quote | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function checkCart() {
    if (pending) return
    setPending(true)
    setQuote(null)
    setError(null)
    try {
      setQuote(await fetchLedgerCartQuote(email, checkoutLines(cart, products)))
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
        <button type="submit" disabled={pending || cart.length === 0}
          className="w-full bg-espresso px-4 py-3 text-sm text-ivory disabled:opacity-40">
          {pending ? 'Kontakter server …' : 'Kontroller pris og lager'}
        </button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-rust">{error}</p>}
      {quote && <div role="status" className="mt-4 space-y-2 text-sm">
        {quote.lines.map(line => <p key={line.sku}>{line.sku} × {line.quantity}: {formatPrice(line.lineTotalOre / 100)}</p>)}
        <p className="font-semibold">Kontrollert varesum: {formatPrice(quote.subtotalOre / 100)}</p>
        <p>Frakt er ikke beregnet. Pris og lager kan endres. Ingen reservasjon, betaling eller bekreftet ordre.</p>
      </div>}
    </section>
  )
}
