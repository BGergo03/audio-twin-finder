import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import CopyButton from '../components/CopyButton.tsx'
import ShareButton from '../components/ShareButton.tsx'
import Ticket, { type TicketField } from '../components/Ticket.tsx'
import { loadCities, type City } from '../lib/cities.ts'
import { WIPE_DATE_LABEL } from '../lib/site.ts'
import { deleteEntry, getStatus, type Entry, type Match, type TicketStatus } from '../lib/status.ts'
import { monthYear, PLATFORM_LABELS, profileUrl, ticketSerial, titleCase } from '../lib/ticket.ts'
import { removeToken } from '../lib/storage.ts'

type Load = { phase: 'loading' } | { phase: 'error' } | { phase: 'missing' } | { phase: 'ready'; data: TicketStatus }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** Refetch at most this often when the tab regains focus. */
const REFRESH_GAP_MS = 5000

export default function Status() {
  const { token = '' } = useParams()
  const location = useLocation()
  const fresh = (location.state as { fresh?: boolean } | null)?.fresh === true

  const [load, setLoad] = useState<Load>({ phase: 'loading' })
  const [serial, setSerial] = useState<string | null>(null)
  const inFlight = useRef(false)
  const lastFetch = useRef(0)

  const fetchStatus = useCallback(
    async () => {
      if (inFlight.current) return
      inFlight.current = true
      lastFetch.current = Date.now()
      try {
        const data = await getStatus(token)
        if (data) {
          setLoad({ phase: 'ready', data })
        } else {
          removeToken(token)
          setLoad({ phase: 'missing' })
        }
      } catch {
        // A failed background refresh keeps what's on screen; only a first load shows the error.
        setLoad((prev) => (prev.phase === 'ready' ? prev : { phase: 'error' }))
      } finally {
        inFlight.current = false
      }
    },
    [token],
  )

  useEffect(() => {
    void fetchStatus()
    ticketSerial(token)
      .then(setSerial)
      .catch(() => setSerial(null))
  }, [token, fetchStatus])

  // People leave this tab open and come back to it: check again when they do.
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState !== 'visible') return
      if (Date.now() - lastFetch.current < REFRESH_GAP_MS) return
      void fetchStatus()
    }
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [fetchStatus])

  const link = `${window.location.origin}/t/${token}`

  if (load.phase === 'missing') {
    return (
      <section className="status status--plain" aria-labelledby="status-title">
        <h1 id="status-title" className="status__title">
          This link doesn’t exist
        </h1>
        <p className="status__lede">
          It may have been deleted, or part of it went missing when it was copied. If you deleted your entry, you can
          post a new half any time.
        </p>
        <div className="status__actions">
          <Link to="/find" className="stub stub--green">
            Post a new half
          </Link>
          <Link to="/" className="stub stub--outline">
            Back to the start
          </Link>
        </div>
      </section>
    )
  }

  if (load.phase === 'error') {
    return (
      <section className="status status--plain" aria-labelledby="status-title">
        <h1 id="status-title" className="status__title">
          We couldn’t reach your ticket
        </h1>
        <p className="status__lede">
          Your link is fine; the connection didn’t get through. Check your signal and try again.
        </p>
        <div className="status__actions">
          <button type="button" className="stub stub--green" onClick={() => {
              setLoad({ phase: 'loading' })
              void fetchStatus()
            }}>
            Try again
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="status" aria-labelledby="status-title" aria-busy={load.phase === 'loading' || undefined}>
      {fresh ? <LinkSlip link={link} /> : null}

      {load.phase === 'loading' ? (
        <header className="status__intro">
          <h1 id="status-title" className="status__title">
            Checking your ticket
          </h1>
          <p className="status__lede status__lede--quiet">One moment.</p>
        </header>
      ) : (
        <Ready data={load.data} serial={serial} fresh={fresh} />
      )}

      <Manage token={token} link={link} showLink={!fresh} />
    </section>
  )
}

/* ── Fresh visit: keep the link ─────────────────────────────────────────── */

function LinkSlip({ link }: { link: string }) {
  return (
    <section className="keep" aria-labelledby="keep-title">
      <h2 id="keep-title" className="keep__title">
        Keep this link
      </h2>
      <p className="keep__body">
        Bookmark it, it’s the only way back. There’s no account and no email, so if you lose it, nobody can send it to
        you.
      </p>
      <p className="keep__url">{link}</p>
      <CopyButton
        text={link}
        label="Copy your link"
        tone="green"
        className="keep__copy"
        copied="Link copied. Put it somewhere you’ll find it again: notes, a message to yourself."
        fallback="Couldn’t copy automatically. Press and hold the link above to copy it."
      />
    </section>
  )
}

/* ── The ticket and what it says ────────────────────────────────────────── */

const HEADS: Record<TicketStatus['status'], string> = {
  waiting: 'Waiting for your twin',
  wanted: 'Someone is looking for you',
  matched: 'Your twin is here',
}

function Ready({ data, serial, fresh }: { data: TicketStatus; serial: string | null; fresh: boolean }) {
  const { entry, status, matches } = data
  const cities = useCityNames(entry)

  const title = fresh && status === 'waiting' ? 'Your half is posted' : HEADS[status]

  return (
    <>
      <header className="status__intro">
        <h1 id="status-title" className="status__title">
          {title}
        </h1>
        {status === 'matched' ? (
          <p className="status__lede">
            Your two cards describe each other. They can see your handle too, so either of you can say hello first.
          </p>
        ) : status === 'wanted' ? (
          <p className="status__lede">
            Someone out there has you as their twin, but Spotify paired you with someone else: your card doesn’t
            describe them. Because it only goes one way, neither of you sees the other’s handle.
          </p>
        ) : (
          <p className="status__lede">
            {fresh
              ? 'When your twin posts their half and the two cards describe each other, their handle shows up here.'
              : 'No card fits yours yet. Your twin has to find this site too, so post it where they might see it.'}
          </p>
        )}
      </header>

      {status === 'matched' ? (
        <Handles matches={matches} />
      ) : (
        <div className="status__actions">
          <ShareButton tone={fresh ? 'bone' : 'green'} label="Share this site" />
        </div>
      )}

      <Ticket
        className="status__ticket"
        serial={serial ?? 'Nº ··· ···'}
        mine={{
          label: 'You',
          holes: status === 'waiting' ? 1 : 2,
          markLabel:
            status === 'waiting'
              ? 'Posted, waiting'
              : status === 'wanted'
                ? 'Posted, and someone has looked for you'
                : undefined,
          fields: mineFields(entry, cities.mine),
        }}
        twin={{
          label: 'Your twin',
          stamp: status === 'matched' ? 'Paired' : undefined,
          markLabel: status === 'matched' ? 'Paired' : undefined,
          fields: twinFields(entry, cities.twin),
        }}
        caption={<TicketCaption entry={entry} status={status} />}
      />
    </>
  )
}

function TicketCaption({ entry, status }: { entry: Entry; status: TicketStatus['status'] }) {
  return (
    <>
      You two hop from “{entry.artist_a}” to “{entry.artist_b}”.{' '}
      {status === 'matched' ? 'Your twin can see' : 'Your twin will see'} your{' '}
      {entry.contact_platform === 'other' ? 'contact' : PLATFORM_LABELS[entry.contact_platform]},{' '}
      <span className="handle-inline">{entry.contact_handle}</span>
      {status === 'matched' ? '.' : ', once you match.'}
      {status === 'wanted' ? (
        <>
          {' '}
          One wrong detail is enough to keep two halves apart, so check what you copied. You can delete this half and
          post it again.
        </>
      ) : null}
    </>
  )
}

function mineFields(e: Entry, city: string | null): TicketField[] {
  const fields: TicketField[] = [
    { label: 'Lives in', value: city ?? undefined },
    { label: 'Age', value: String(e.my_age) },
    { label: 'Star sign', value: cap(e.my_sign) },
  ]
  if (e.my_listen_time) fields.push({ label: 'Listens', value: cap(e.my_listen_time) })
  if (e.my_joined) fields.push({ label: 'Joined', value: monthYear(e.my_joined) })
  return fields
}

function twinFields(e: Entry, city: string | null): TicketField[] {
  return [
    { label: 'Lives in', value: city ?? undefined },
    { label: 'Age', value: String(e.twin_age) },
    { label: 'Star sign', value: cap(e.twin_sign) },
    { label: 'Listens', value: cap(e.twin_listen_time) },
    { label: 'Joined', value: monthYear(e.twin_joined) },
  ]
}

/**
 * Cities typed by hand (or stored by name) print from the entry. Older entries only carry a
 * GeoNames id; those wait for the city list, and stay blank if it can't load.
 */
function useCityNames(e: Entry): { mine: string | null; twin: string | null } {
  const byName = (name: string | null, cc: string | null) => (name && cc ? `${titleCase(name)}, ${cc}` : null)
  const needsList = (e.my_city_id !== null && !e.my_city_name) || (e.twin_city_id !== null && !e.twin_city_name)
  const [byId, setById] = useState<Map<number, City> | null>(null)

  useEffect(() => {
    if (!needsList) return
    let alive = true
    loadCities()
      .then((idx) => alive && setById(idx.byId))
      .catch(() => {})
    return () => {
      alive = false
    }
  }, [needsList])

  const resolve = (id: number | null, name: string | null, cc: string | null) => {
    const listed = id !== null ? byId?.get(id) : undefined
    if (listed) return `${listed.name}, ${listed.cc}`
    return byName(name, cc)
  }

  return {
    mine: resolve(e.my_city_id, e.my_city_name, e.my_city_cc),
    twin: resolve(e.twin_city_id, e.twin_city_name, e.twin_city_cc),
  }
}

/* ── Matched: how to reach them ─────────────────────────────────────────── */

const posted = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' })

function Handles({ matches }: { matches: Match[] }) {
  return (
    <div className="reach">
      <ul className="reach__list">
        {matches.map((m, i) => (
          <li className="slip" key={`${m.platform}:${m.handle}:${m.created_at}`}>
            <HandleSlip match={m} primary={i === 0} />
          </li>
        ))}
      </ul>
      {matches.length > 1 ? (
        <p className="reach__note">
          More than one half fits yours. Usually that’s your twin posting twice, so these may be the same person.
        </p>
      ) : null}
    </div>
  )
}

function HandleSlip({ match, primary }: { match: Match; primary: boolean }) {
  const url = profileUrl(match.platform, match.handle)
  const where = match.platform === 'other' ? 'Elsewhere' : `On ${PLATFORM_LABELS[match.platform]}`
  return (
    <>
      <p className="slip__where">
        {where}
        <span className="slip__date"> · posted {posted.format(new Date(match.created_at))}</span>
      </p>
      <p className="slip__handle">{match.handle}</p>
      <div className="slip__actions">
        {url ? (
          <a
            className={`stub ${primary ? 'stub--green' : 'stub--bone'}`}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Open their profile
            <span className="visually-hidden"> on {PLATFORM_LABELS[match.platform]} (opens in a new tab)</span>
          </a>
        ) : null}
        <CopyButton
          text={match.handle}
          label={url ? 'Copy' : 'Copy their name'}
          tone={url ? 'outline' : primary ? 'green' : 'bone'}
          copied={
            match.platform === 'discord'
              ? 'Copied. In Discord, add them as a friend with this username.'
              : 'Copied. Paste it wherever you’ll look them up.'
          }
          fallback="Couldn’t copy automatically. Press and hold the name to copy it."
        />
      </div>
    </>
  )
}

/* ── Your link, and deleting ────────────────────────────────────────────── */

function Manage({ token, link, showLink }: { token: string; link: string; showLink: boolean }) {
  return (
    <section className="manage" aria-label="Your link and your entry">
      {showLink ? (
        <div className="manage__row">
          <p className="manage__text">
            This page’s link is the only way back. Keep it somewhere safe, or copy it to open on another device.
          </p>
          <CopyButton
            text={link}
            label="Copy your link"
            tone="outline"
            copied="Link copied. Put it somewhere you’ll find it again."
            fallback="Couldn’t copy automatically. Copy it from your browser’s address bar."
          />
        </div>
      ) : null}
      <div className="manage__row">
        <p className="manage__text">
          Changed your mind? Deleting removes your half and your handle from our database. Everything is wiped on {WIPE_DATE_LABEL}{' '}
          anyway.
        </p>
        <DeleteEntry token={token} />
      </div>
    </section>
  )
}

function DeleteEntry({ token }: { token: string }) {
  const navigate = useNavigate()
  const dialogRef = useRef<HTMLDialogElement>(null)
  const keepRef = useRef<HTMLButtonElement>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)

  function open() {
    setFailed(false)
    dialogRef.current?.showModal()
    keepRef.current?.focus() // start on the safe choice
  }

  async function confirm() {
    if (busy) return
    setBusy(true)
    setFailed(false)
    try {
      await deleteEntry(token) // false means it was already gone, which is just as deleted
      removeToken(token)
      dialogRef.current?.close()
      navigate('/', { replace: true, state: { deleted: true } })
    } catch {
      setBusy(false)
      setFailed(true)
    }
  }

  return (
    <>
      <button type="button" className="stub stub--outline" onClick={open}>
        Delete my entry
      </button>
      <dialog
        ref={dialogRef}
        className="confirm"
        aria-labelledby="confirm-title"
        aria-describedby="confirm-body"
        onClick={(e) => {
          // A tap on the dimmed counter around the slip closes it, like Esc.
          if (e.target === e.currentTarget && !busy) e.currentTarget.close()
        }}
        onCancel={(e) => busy && e.preventDefault()}
      >
        <div className="confirm__sheet">
          <h2 id="confirm-title" className="confirm__title">
            Delete your half?
          </h2>
          <p id="confirm-body" className="confirm__body">
            Your answers and your handle are removed from our database, and this link stops working. If your twin posts later,
            they won’t find you.
          </p>
          {failed ? (
            <p className="confirm__error" role="alert">
              That didn’t go through. Your entry is still there; check your connection and try again.
            </p>
          ) : null}
          <div className="confirm__actions">
            <button
              type="button"
              className="stub stub--danger"
              onClick={() => void confirm()}
              aria-disabled={busy || undefined}
            >
              {busy ? 'Deleting…' : 'Delete it'}
            </button>
            <button
              type="button"
              ref={keepRef}
              className="stub stub--outline"
              onClick={() => dialogRef.current?.close()}
              disabled={busy}
            >
              Keep it
            </button>
          </div>
        </div>
      </dialog>
    </>
  )
}

