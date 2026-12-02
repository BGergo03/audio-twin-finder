import { useEffect, useState } from 'react'
import { SHARE_TEXT, SITE_NAME } from '../lib/site.ts'

type Props = { label?: string; tone?: 'green' | 'bone'; className?: string }

export default function ShareButton({ label = 'Share this site', tone = 'bone', className }: Props) {
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(t)
  }, [toast])

  async function share() {
    const url = window.location.origin
    if (navigator.share) {
      try {
        await navigator.share({ title: SITE_NAME, text: SHARE_TEXT, url })
        return
      } catch (err) {
        // The user closed the share sheet: nothing to do.
        if (err instanceof DOMException && err.name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(`${SHARE_TEXT} ${url}`)
      setToast('Link copied. Paste it anywhere your twin might see it.')
    } catch {
      setToast(`Couldn't copy automatically. The link is ${url}`)
    }
  }

  return (
    <>
      <button type="button" className={['stub', `stub--${tone}`, className].filter(Boolean).join(' ')} onClick={share}>
        {label}
      </button>
      <div className="toast" role="status" aria-live="polite">
        {toast ? <p className="toast__body">{toast}</p> : null}
      </div>
    </>
  )
}
