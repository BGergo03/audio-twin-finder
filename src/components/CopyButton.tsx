import { useEffect, useState } from 'react'

type Props = {
  text: string
  label: string
  /** Toast after a successful copy. */
  copied: string
  /** Toast when the clipboard is unavailable; say where to copy it by hand. */
  fallback: string
  tone?: 'green' | 'bone' | 'outline'
  className?: string
}

export default function CopyButton({ text, label, copied, fallback, tone = 'bone', className }: Props) {
  const [toast, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const t = window.setTimeout(() => setToast(null), 3200)
    return () => window.clearTimeout(t)
  }, [toast])

  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setToast(copied)
    } catch {
      setToast(fallback)
    }
  }

  return (
    <>
      <button type="button" className={['stub', `stub--${tone}`, className].filter(Boolean).join(' ')} onClick={copy}>
        {label}
      </button>
      <div className="toast" role="status" aria-live="polite">
        {toast ? <p className="toast__body">{toast}</p> : null}
      </div>
    </>
  )
}
