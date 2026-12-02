import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import ShareButton from '../components/ShareButton.tsx'
import Ticket from '../components/Ticket.tsx'
import { WIPE_DATE_LABEL } from '../lib/site.ts'
import { getTokens } from '../lib/storage.ts'
import { getStats, type Stats } from '../lib/supabase.ts'

const EXAMPLE_FIELDS = ['Lives in', 'Age', 'Star sign', 'Listens']

export default function Landing() {
  const [stats, setStats] = useState<Stats | null>(null)
  const [tokens] = useState(getTokens)
  const location = useLocation()
  const navigate = useNavigate()
  // Coming back from deleting an entry: say so once, then drop the flag so a reload doesn't repeat it.
  const [deleted, setDeleted] = useState(() => (location.state as { deleted?: boolean } | null)?.deleted === true)

  useEffect(() => {
    if ((location.state as { deleted?: boolean } | null)?.deleted === true) {
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location, navigate])

  useEffect(() => {
    if (!deleted) return
    const t = window.setTimeout(() => setDeleted(false), 4200)
    return () => window.clearTimeout(t)
  }, [deleted])

  useEffect(() => {
    let alive = true
    getStats()
      .then((s) => alive && setStats(s))
      .catch(() => {
        // The counter is a nice-to-have; leave it out rather than show an error.
      })
    return () => {
      alive = false
    }
  }, [])

  return (
    <>
      <div className="toast" role="status" aria-live="polite">
        {deleted ? <p className="toast__body">Your entry is deleted from our database.</p> : null}
      </div>
      <section className="hero" aria-labelledby="hero-title">
        <h1 id="hero-title" className="hero__title">
          Spotify paired you with a stranger. <span className="hero__em">Let’s find them.</span>
        </h1>

        <Ticket
          className="hero__ticket"
          serial="Nº 041 722"
          animateSeat
          mine={{
            label: 'You',
            stamp: 'Example',
            fields: [
              { label: 'Lives in', value: 'Budapest, HU' },
              { label: 'Age', value: '25' },
              { label: 'Star sign', value: 'Leo' },
              { label: 'Listens', value: 'Evenings' },
            ],
          }}
          twin={{ label: 'Your twin', serial: 'Nº ??? ???', blank: true, fields: EXAMPLE_FIELDS.map((label) => ({ label })) }}
          caption="Your half is about you. Your twin’s half is copied from the card Wrapped showed you."
        />

        <div className="hero__action">
          <Link to="/find" className="stub stub--green stub--lg">
            Find the other half
          </Link>
          <Counter stats={stats} />
        </div>

        {tokens.length > 0 ? <ReturningTickets tokens={tokens} /> : null}
      </section>

      <section className="explain" aria-labelledby="explain-title">
        <p id="explain-title" className="explain__lede">
          Your Wrapped twin is a real listener in another country. If they come here too, we line up your two halves.
          When they fit, you each see how to reach the other.
        </p>

        <ol className="steps">
          <li className="steps__item">
            <span className="steps__mark steps__mark--hole" aria-hidden="true" />
            <h2 className="steps__title">Fill in your half</h2>
            <p>A few things about you, and what your twin card says: their city, age, star sign, and the two artists you hop between.</p>
          </li>
          <li className="steps__item">
            <span className="steps__mark steps__mark--serial" aria-hidden="true">
              Nº 041 722
            </span>
            <h2 className="steps__title">Keep your link</h2>
            <p>You get a private link instead of an account. It’s the only way back, so bookmark it.</p>
          </li>
          <li className="steps__item">
            <span className="steps__mark stamp" aria-hidden="true">
              Paired
            </span>
            <h2 className="steps__title">Wait for the other half</h2>
            <p>When your twin fills in theirs and both cards describe each other, you each see the other’s handle.</p>
          </li>
        </ol>
      </section>

      <section className="fineprint" aria-labelledby="fineprint-title">
        <h2 id="fineprint-title" className="fineprint__title">What we keep, and for how long</h2>
        <dl className="fineprint__list">
          <div>
            <dt>We store</dt>
            <dd>What you type into the form: your city, age and star sign, your twin card, and one contact handle.</dd>
          </div>
          <div>
            <dt>We never ask for</dt>
            <dd>Your name, email, phone number or Spotify login. There are no accounts and we set no cookies. Your ticket link is kept in your browser so you can find it again, and the bot check on the form is run by Cloudflare.</dd>
          </div>
          <div>
            <dt>Who sees your handle</dt>
            <dd>Only your twin, and only if their card and yours describe each other. No other visitor can see it.</dd>
          </div>
          <div>
            <dt>Gone on {WIPE_DATE_LABEL}</dt>
            <dd>Every entry is deleted automatically on that date. You can delete yours sooner from your link. Lost it? See <Link to="/privacy">privacy</Link>.</dd>
          </div>
        </dl>
      </section>

      <section className="close" aria-labelledby="close-title">
        <h2 id="close-title" className="close__title">Your twin has to find this page too.</h2>
        <p className="close__body">They’re in another country and probably as curious as you are. Post the link where they might see it.</p>
        <div className="close__actions">
          <ShareButton />
          <Link to="/find" className="stub stub--green">
            Find the other half
          </Link>
        </div>
      </section>
    </>
  )
}

function Counter({ stats }: { stats: Stats | null }) {
  // Reserve the line while loading so the page doesn't jump when the number lands.
  if (!stats) return <p className="counter" aria-hidden="true" />
  // waiting counts only unmatched halves, so it can be 0 while pairs exist.
  if (stats.waiting === 0 && stats.reunited === 0) {
    return <p className="counter">No halves posted yet. Yours could be the first.</p>
  }
  return (
    <p className="counter">
      {stats.waiting > 0 ? (
        <span>
          <Serial n={stats.waiting} /> {stats.waiting === 1 ? 'half waiting' : 'halves waiting'}
        </span>
      ) : null}
      {stats.reunited > 0 ? (
        <span>
          <Serial n={stats.reunited} /> {stats.reunited === 1 ? 'pair reunited' : 'pairs reunited'}
        </span>
      ) : null}
    </p>
  )
}

/** Numbering-machine style: zero-padded, the padding printed faint. */
function Serial({ n }: { n: number }) {
  const digits = String(n)
  const pad = '0'.repeat(Math.max(0, 5 - digits.length))
  return (
    <span className="serial" aria-label={digits}>
      <span className="serial__pad" aria-hidden="true">
        {pad}
      </span>
      <span aria-hidden="true">{digits}</span>
    </span>
  )
}

function ReturningTickets({ tokens }: { tokens: string[] }) {
  return (
    <nav className="returning" aria-label="Your tickets">
      <p className="returning__label">{tokens.length === 1 ? 'You already have a ticket.' : 'You already have tickets.'}</p>
      <ul className="returning__list">
        {tokens.map((t, i) => (
          <li key={t}>
            <Link to={`/t/${t}`} className="stub stub--outline">
              {tokens.length === 1 ? 'Check your ticket' : `Check ticket ${i + 1}`}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  )
}
