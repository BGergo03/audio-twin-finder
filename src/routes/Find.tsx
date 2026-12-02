import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { CONTACT_PLATFORMS, LISTEN_TIMES, STAR_SIGNS, type ContactPlatform } from '@shared/schema.ts'
import CityInput from '../components/CityInput.tsx'
import { Callout, ChoiceField, MonthYearField, SelectField, TextField } from '../components/FormFields.tsx'
import Turnstile from '../components/Turnstile.tsx'
import TwinCardExample from '../components/TwinCardExample.tsx'
import {
  clearDraft,
  issuesToErrors,
  loadDraft,
  saveDraft,
  toSubmission,
  validate,
  type FieldErrors,
  type FormState,
  type PersonState,
} from '../lib/findForm.ts'
import { addToken } from '../lib/storage.ts'
import { submitEntry, type SubmitResult } from '../lib/submit.ts'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const SIGN_OPTIONS = STAR_SIGNS.map((s) => ({ value: s, label: cap(s) }))
const LISTEN_OPTIONS = LISTEN_TIMES.map((t) => ({ value: t, label: cap(t) }))

const PLATFORM_LABELS: Record<ContactPlatform, string> = {
  instagram: 'Instagram',
  x: 'X',
  threads: 'Threads',
  tiktok: 'TikTok',
  discord: 'Discord',
  snapchat: 'Snapchat',
  other: 'Other',
}
const PLATFORM_OPTIONS = CONTACT_PLATFORMS.map((p) => ({ value: p, label: PLATFORM_LABELS[p] }))

const FAILURE_COPY: Record<Exclude<SubmitResult, { ok: true }>['kind'], string> = {
  validation: 'A few answers didn’t pass our check. They’re marked above.',
  turnstile: 'The bot check didn’t go through. It has been reset: tick it again, then post.',
  too_large: 'That’s more text than we can take. Shorten the longest answers and try again.',
  server: 'We couldn’t save your half just now. Your answers are still here; try again in a minute.',
  network: 'No connection reached us. Your answers are still here; check your signal and try again.',
}

const digitsOnly = (v: string, max: number) => v.replace(/\D+/g, '').slice(0, max)

function Opt() {
  return <span className="field__opt"> · optional</span>
}

export default function Find() {
  const navigate = useNavigate()
  const formRef = useRef<HTMLFormElement>(null)

  const [form, setForm] = useState<FormState>(loadDraft)
  const [touched, setTouched] = useState<Set<string>>(() => new Set())
  const [submitted, setSubmitted] = useState(false)
  const [serverErrors, setServerErrors] = useState<FieldErrors>({})
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)
  const [turnstileReset, setTurnstileReset] = useState(0)
  const [sending, setSending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)
  const [focusRequest, setFocusRequest] = useState(0)

  useEffect(() => saveDraft(form), [form])

  // After a failed attempt, move focus to the first field that needs fixing.
  useEffect(() => {
    if (focusRequest === 0) return
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [focusRequest])

  const live = validate(form, turnstileToken)
  const errorFor = (key: string) => (submitted || touched.has(key) ? (serverErrors[key] ?? live[key]) : undefined)
  const touch = (key: string) => setTouched((t) => (t.has(key) ? t : new Set(t).add(key)))

  const touchCity = (who: 'me' | 'twin') => {
    touch(`${who}.cityName`)
    touch(`${who}.countryCode`)
  }
  // In list mode, any missing city part means one thing: nothing was picked yet.
  const listCityError = (who: 'me' | 'twin') =>
    errorFor(`${who}.cityName`) || errorFor(`${who}.countryCode`) || errorFor(`${who}.cityId`)
      ? 'Pick a city from the list, or choose “Enter it yourself”'
      : undefined
  const manualCityErrors = (who: 'me' | 'twin') => ({
    name: errorFor(`${who}.cityName`),
    cc: errorFor(`${who}.countryCode`),
  })

  function update(fn: (f: FormState) => FormState) {
    setForm(fn)
    setServerErrors({})
  }
  const setPerson = (who: 'me' | 'twin', patch: Partial<PersonState>) =>
    update((f) => ({ ...f, [who]: { ...f[who], ...patch } }))
  const setStory = (patch: Partial<FormState['story']>) => update((f) => ({ ...f, story: { ...f.story, ...patch } }))
  const setContact = (patch: Partial<FormState['contact']>) =>
    update((f) => ({ ...f, contact: { ...f.contact, ...patch } }))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (sending) return
    setSubmitted(true)
    setFailure(null)

    if (Object.keys(live).length > 0) {
      setFocusRequest((n) => n + 1)
      return
    }

    setSending(true)
    const result = await submitEntry(toSubmission(form, turnstileToken))
    if (result.ok) {
      addToken(result.token)
      clearDraft()
      navigate(`/t/${result.token}`, { state: { fresh: true } })
      return
    }

    setSending(false)
    setTurnstileReset((n) => n + 1) // a token is single-use, so every failed attempt needs a fresh one
    setFailure(FAILURE_COPY[result.kind])
    if (result.kind === 'validation') {
      setServerErrors(issuesToErrors(result.issues))
      setFocusRequest((n) => n + 1)
    }
  }

  const ccOf = (p: PersonState) => p.cityManual?.cc || p.city?.cc || ''
  const sameCountry = ccOf(form.me) !== '' && ccOf(form.me) === ccOf(form.twin)
  const platform = form.contact.platform
  // A missing city reports both its name and its country; count it once.
  const errorKeys = submitted ? Object.keys({ ...live, ...serverErrors }) : []
  const errorCount = errorKeys.filter(
    (k) => !(k.endsWith('.countryCode') && errorKeys.includes(k.replace('countryCode', 'cityName'))),
  ).length

  return (
    <section className="find" aria-labelledby="find-title">
      <header className="find__intro">
        <h1 id="find-title" className="find__title">
          Fill in your half
        </h1>
        <p className="find__lede">
          Keep your twin card open (or a screenshot of it). It takes about two minutes, and we never ask for your name
          or email.
        </p>
      </header>

      <form ref={formRef} className="find__form" noValidate onSubmit={onSubmit}>
        <div className="halves">
          <Panel stock="mine" title="About you" part={1} id="about-you">
            <div onBlur={() => touchCity('me')}>
              <CityInput
                label="Your city"
                name="me-city"
                value={form.me.city}
                onChange={(city) => setPerson('me', { city })}
                manual={form.me.cityManual}
                onManualChange={(cityManual) => setPerson('me', { cityManual })}
                error={listCityError('me')}
                manualErrors={manualCityErrors('me')}
              />
            </div>
            <div className="pair">
              <TextField
                label="Your age"
                className="pair__narrow"
                inputMode="numeric"
                autoComplete="off"
                enterKeyHint="next"
                value={form.me.age}
                onChange={(v) => setPerson('me', { age: digitsOnly(v, 3) })}
                onBlur={() => touch('me.age')}
                error={errorFor('me.age')}
              />
              <SelectField
                label="Your star sign"
                placeholder="Pick one"
                options={SIGN_OPTIONS}
                value={form.me.sign}
                onChange={(v) => setPerson('me', { sign: v as PersonState['sign'] })}
                onBlur={() => touch('me.sign')}
                error={errorFor('me.sign')}
              />
            </div>
            <ChoiceField
              legend={
                <>
                  When you usually listen
                  <Opt />
                </>
              }
              name="me-listen"
              value={form.me.listenTime}
              onChange={(v) => setPerson('me', { listenTime: v as PersonState['listenTime'] })}
              options={[...LISTEN_OPTIONS, { value: '', label: 'Not sure' }]}
              error={errorFor('me.listenTime')}
            />
            <MonthYearField
              legend={
                <>
                  When you joined Spotify
                  <Opt />
                </>
              }
              name="me-joined"
              month={form.me.joinedMonth}
              year={form.me.joinedYear}
              onChange={(joinedMonth, joinedYear) => setPerson('me', { joinedMonth, joinedYear })}
              onBlur={() => touch('me.joined')}
              hint="Your Spotify account page shows it. Leave it blank if you’re not sure: a wrong date can cost you the match."
              error={errorFor('me.joined')}
            />
            <div className="panel__serial" aria-hidden="true">
              <span className="panel__serial-number">
                Nº <span className="panel__serial-blank" /> <span className="panel__serial-blank" />
              </span>
              <span className="panel__serial-note">Your ticket number is printed when you post.</span>
            </div>
            <p className="panel__foot">
              Your twin’s card shows these same facts about you, so put what’s true for you, not what your card says.
            </p>
          </Panel>

          <Panel stock="twin" title="Your twin’s card" part={2} id="twin-card">
            <TwinCardExample />
            <div onBlur={() => touchCity('twin')}>
              <CityInput
                label="Their city"
                marker={<Callout n={1} />}
                name="twin-city"
                value={form.twin.city}
                onChange={(city) => setPerson('twin', { city })}
                manual={form.twin.cityManual}
                onManualChange={(cityManual) => setPerson('twin', { cityManual })}
                manualErrors={manualCityErrors('twin')}
                hint={
                  sameCountry
                    ? 'That’s your country too. Spotify picks twins from another country, so check the city on the card.'
                    : undefined
                }
                error={listCityError('twin')}
              />
            </div>
            <div className="pair">
              <TextField
                label={
                  <>
                    <Callout n={2} />
                    Their age
                  </>
                }
                className="pair__narrow"
                inputMode="numeric"
                autoComplete="off"
                enterKeyHint="next"
                value={form.twin.age}
                onChange={(v) => setPerson('twin', { age: digitsOnly(v, 3) })}
                onBlur={() => touch('twin.age')}
                error={errorFor('twin.age')}
              />
              <SelectField
                label={
                  <>
                    <Callout n={3} />
                    Their star sign
                  </>
                }
                placeholder="Pick one"
                options={SIGN_OPTIONS}
                value={form.twin.sign}
                onChange={(v) => setPerson('twin', { sign: v as PersonState['sign'] })}
                onBlur={() => touch('twin.sign')}
                error={errorFor('twin.sign')}
              />
            </div>
            <ChoiceField
              legend={
                <>
                  <Callout n={4} />
                  When they usually listen
                </>
              }
              name="twin-listen"
              value={form.twin.listenTime}
              onChange={(v) => setPerson('twin', { listenTime: v as PersonState['listenTime'] })}
              options={LISTEN_OPTIONS}
              error={errorFor('twin.listenTime')}
            />
            <MonthYearField
              legend={
                <>
                  <Callout n={5} />
                  When they joined Spotify
                </>
              }
              name="twin-joined"
              month={form.twin.joinedMonth}
              year={form.twin.joinedYear}
              onChange={(joinedMonth, joinedYear) => setPerson('twin', { joinedMonth, joinedYear })}
              onBlur={() => touch('twin.joined')}
              error={errorFor('twin.joined')}
            />
          </Panel>
        </div>

        <Panel stock="counter" title="How you’re connected" part={3} id="connected">
          <fieldset className={`hop${errorFor('story.artistA') || errorFor('story.artistB') ? ' has-error' : ''}`}>
            <legend className="field__label">The artist hop on your card</legend>
            <div className="hop__line" aria-hidden="true">
              You two hop from
            </div>
            <TextField
              label="First artist"
              hideLabel
              className="hop__field"
              autoComplete="off"
              enterKeyHint="next"
              placeholder="First artist"
              value={form.story.artistA}
              onChange={(artistA) => setStory({ artistA })}
              onBlur={() => touch('story.artistA')}
              error={errorFor('story.artistA')}
              maxLength={200}
            />
            <div className="hop__line" aria-hidden="true">
              to
            </div>
            <TextField
              label="Second artist"
              hideLabel
              className="hop__field"
              autoComplete="off"
              enterKeyHint="next"
              placeholder="Second artist"
              value={form.story.artistB}
              onChange={(artistB) => setStory({ artistB })}
              onBlur={() => touch('story.artistB')}
              error={errorFor('story.artistB')}
              maxLength={200}
            />
          </fieldset>
          <p className="field__hint hop__hint">
            Copy them as written, like “Taylor Swift” and “Bad Bunny”. Either order works, and small typos are fine.
          </p>
        </Panel>

        <Panel stock="counter" title="How your twin can reach you" part={4} id="reach">
          <ChoiceField
            legend="Where to find you"
            name="platform"
            className="platforms"
            value={platform}
            onChange={(v) => {
              setContact({ platform: v as ContactPlatform })
              touch('contact.platform')
            }}
            options={PLATFORM_OPTIONS}
            error={errorFor('contact.platform')}
          />
          <TextField
            label={platform === 'other' ? 'Where, and your name there' : 'Your handle'}
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="done"
            maxLength={64}
            placeholder={
              platform === 'other' ? 'Bluesky: @you.bsky.social' : platform === 'discord' ? 'yourname' : '@yourname'
            }
            value={form.contact.handle}
            onChange={(handle) => setContact({ handle })}
            onBlur={() => touch('contact.handle')}
            error={errorFor('contact.handle')}
          />
          <p className="promise">
            <span className="promise__hole" aria-hidden="true" />
            Only shown to your twin, and only if they find you too. Nobody else sees it.
          </p>
        </Panel>

        <div className="send">
          <Turnstile
            onToken={setTurnstileToken}
            resetKey={turnstileReset}
            error={submitted ? errorFor('turnstileToken') : undefined}
          />

          <div className="send__status" role="alert">
            {failure ? (
              <p className="send__failure">{failure}</p>
            ) : errorCount > 0 ? (
              <p className="send__failure">
                {errorCount === 1 ? 'One answer needs fixing' : `${errorCount} answers need fixing`} before you can post.
                They’re marked above.
              </p>
            ) : null}
          </div>

          <button type="submit" className="stub stub--green stub--lg send__button" aria-disabled={sending || undefined}>
            {sending ? 'Posting…' : 'Post my half'}
          </button>
          <p className="send__note">
            Next you get a private link. It’s the only way back to your ticket, so keep it somewhere safe.
          </p>
        </div>
      </form>
    </section>
  )
}

function Panel({
  stock,
  title,
  part,
  id,
  children,
}: {
  stock: 'mine' | 'twin' | 'counter'
  title: string
  part: number
  id: string
  children: ReactNode
}) {
  return (
    <section className={`panel panel--${stock}`} aria-labelledby={`${id}-title`}>
      <div className="panel__head">
        <h2 id={`${id}-title`} className="panel__title">
          {title}
        </h2>
        <span className="panel__part">
          <span className="visually-hidden">Part </span>
          {part}
          <span className="panel__of"> of 4</span>
        </span>
      </div>
      <div className="panel__body">{children}</div>
    </section>
  )
}
