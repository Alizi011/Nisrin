import { useEffect, useRef, useState } from 'react'
import { getPrivateProductImage } from '@/services/nisrinAdminApi'

export default function AdminPrivateProductImage({ productId }: { productId: number }) {
  const [url, setUrl] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const pending = useRef<AbortController | null>(null)
  const objectUrl = useRef<string | null>(null)
  useEffect(() => () => {
    pending.current?.abort()
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
  }, [])

  function hide() {
    pending.current?.abort()
    pending.current = null
    if (objectUrl.current) URL.revokeObjectURL(objectUrl.current)
    objectUrl.current = null
    setUrl('')
    setLoading(false)
    setError('')
  }

  async function show() {
    if (pending.current || objectUrl.current) return
    const controller = new AbortController()
    pending.current = controller
    setError('')
    setLoading(true)
    try {
      const blob = await getPrivateProductImage(productId, controller.signal)
      if (controller.signal.aborted) return
      objectUrl.current = URL.createObjectURL(blob)
      setUrl(objectUrl.current)
    } catch {
      if (!controller.signal.aborted) setError('Kunne ikke vise privat produktbilde. Kontroller innlogging og at bildet finnes.')
    } finally {
      if (pending.current === controller) {
        pending.current = null
        setLoading(false)
      }
    }
  }

  return (
    <div className="mt-2 space-y-2">
      <button type="button" onClick={() => { if (url || loading) hide(); else void show() }}
        className="rounded border px-2 py-1 text-xs">
        {url || loading ? 'Lukk privat bilde' : 'Vis privat bilde'}
      </button>
      {loading && <p role="status" className="text-xs">Henter privat bilde …</p>}
      {url && <img src={url} alt="Lagret produktbilde til privat kontroll"
        onError={() => { hide(); setError('Bildet kunne ikke vises.') }}
        className="max-h-52 max-w-52 object-contain" />}
      {error && <p role="alert" className="text-xs text-red-900">{error}</p>}
    </div>
  )
}
