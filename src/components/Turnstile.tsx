import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { loadTurnstile, type TurnstileApi } from '../lib/turnstile.ts'

type Props = {
  onToken: (token: string | null) => void
  /** Bump to reset the widget (e.g. after a failed submit: tokens are single-use). */
  resetKey: number
  error?: string
  errorId?: string
}

export default function Turnstile({ onToken, resetKey, error, errorId }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const widget = useRef<{ api: TurnstileApi; id: string } | null>(null)
  const tokenCb = useRef(onToken)
  useLayoutEffect(() => {
    tokenCb.current = onToken
  })
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let alive = true
    loadTurnstile()
      .then((api) => {
        if (!alive || !box.current) return
        const id = api.render(box.current, {
          sitekey: import.meta.env.VITE_TURNSTILE_SITE_KEY,
          action: 'submit', // the submit function rejects tokens with any other action
          theme: 'dark',
          size: 'flexible',
          'refresh-expired': 'auto',
          callback: (t) => {
            setFailed(false)
            tokenCb.current(t)
          },
          'expired-callback': () => tokenCb.current(null),
          'error-callback': () => {
            tokenCb.current(null)
            setFailed(true)
          },
        })
        widget.current = { api, id }
      })
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
      if (widget.current) widget.current.api.remove(widget.current.id)
      widget.current = null
    }
  }, [])

  useEffect(() => {
    if (resetKey === 0 || !widget.current) return
    widget.current.api.reset(widget.current.id)
    tokenCb.current(null)
  }, [resetKey])

  return (
    <div className={`check${error ? ' has-error' : ''}`}>
      <div ref={box} className="check__widget" />
      {failed ? (
        <p className="check__note">
          The bot check couldn’t load. A content blocker can stop it; try allowing challenges.cloudflare.com, or reload
          the page. Your answers are kept.
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className="field__error">
          {error}
        </p>
      ) : null}
    </div>
  )
}
