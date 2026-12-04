import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { cityLabel, loadCities, searchCities, type City, type CityIndex } from '../lib/cities.ts'
import { countries } from '../lib/countries.ts'
import type { ManualCity } from '../lib/findForm.ts'

type Props = {
  label: string
  /** Rendered before the label text, e.g. a numbered callout. */
  marker?: ReactNode
  value: City | null
  onChange: (city: City | null) => void
  /** Non-null switches the field to "enter it yourself": a typed name plus a country. */
  manual: ManualCity | null
  onManualChange: (manual: ManualCity | null) => void
  hint?: string
  error?: string
  manualErrors?: { name?: string; cc?: string }
  name?: string
}

type Load = { state: 'idle' | 'loading' | 'failed' } | { state: 'ready'; index: CityIndex }

/**
 * ARIA 1.2 combobox over the GeoNames list (every place with 1,000+ people). Typed text alone is
 * never a value: pick a city, or choose the last option to enter a city and country by hand.
 */
export default function CityInput(props: Props) {
  // Focus only follows a switch the visitor made, never a draft restored on load.
  const [switched, setSwitched] = useState(false)
  const [lastTyped, setLastTyped] = useState('')
  const onManualChange = (m: ManualCity | null) => {
    setSwitched(true)
    if (!m && props.manual) setLastTyped(props.manual.name)
    props.onManualChange(m)
  }
  return props.manual ? (
    <ManualCityInput {...props} manual={props.manual} onManualChange={onManualChange} autoFocus={switched} />
  ) : (
    <ListCityInput {...props} onManualChange={onManualChange} initialText={lastTyped} autoFocus={switched} />
  )
}

function ListCityInput({
  label,
  marker,
  value,
  onChange,
  onManualChange,
  hint,
  error,
  name,
  initialText,
  autoFocus,
}: Props & { initialText: string; autoFocus: boolean }) {
  const id = useId()
  const listId = `${id}-list`
  const hintId = `${id}-hint`
  const errorId = `${id}-error`

  const [text, setText] = useState(value ? cityLabel(value) : initialText)
  const [open, setOpen] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  // iOS Safari blurs the input on a tap in the list before the click fires, whatever pointerdown
  // does; a press that started in the list must not close it before the pick lands.
  const pressingList = useRef(false)

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus()
  }, [autoFocus])
  const [active, setActive] = useState(-1)
  const [load, setLoad] = useState<Load>({ state: 'idle' })

  const results = open && load.state === 'ready' && value === null ? searchCities(load.index, text) : []
  const showList = open && value === null && text.trim() !== ''
  // The last option always offers to type the city in by hand.
  const manualIndex = results.length
  const optionCount = showList ? results.length + 1 : 0

  function ensureLoaded() {
    if (load.state === 'ready' || load.state === 'loading') return
    setLoad({ state: 'loading' })
    loadCities()
      .then((index) => setLoad({ state: 'ready', index }))
      .catch(() => setLoad({ state: 'failed' }))
  }

  function pick(city: City) {
    onChange(city)
    setText(cityLabel(city))
    setOpen(false)
    setActive(-1)
  }

  function enterManually() {
    onChange(null)
    onManualChange({ name: text.trim(), cc: '' })
  }

  function choose(i: number) {
    if (i === manualIndex) enterManually()
    else pick(results[i])
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setOpen(true)
      setActive((i) => (optionCount ? (i + 1) % optionCount : -1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((i) => (optionCount ? (i <= 0 ? optionCount - 1 : i - 1) : -1))
    } else if (e.key === 'Enter') {
      if (showList && optionCount) {
        e.preventDefault() // don't submit the form while choosing
        choose(active >= 0 ? active : results.length ? 0 : manualIndex)
      }
    } else if (e.key === 'Escape') {
      if (showList) {
        e.preventDefault()
        setOpen(false)
        setActive(-1)
      }
    }
  }

  const describedBy = [hint ? hintId : '', error ? errorId : ''].filter(Boolean).join(' ') || undefined
  const optionProps = (i: number) => ({
    id: `${listId}-${i}`,
    role: 'option' as const,
    'aria-selected': i === active,
    onClick: () => choose(i),
    onPointerEnter: () => setActive(i),
  })

  return (
    <div className={`field city${error ? ' has-error' : ''}`}>
      <label className="field__label" htmlFor={id}>
        {marker}
        {label}
      </label>
      <div className="city__control">
        <input
          ref={inputRef}
          id={id}
          name={name}
          className="field__input"
          type="text"
          role="combobox"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="done"
          aria-autocomplete="list"
          aria-expanded={showList}
          aria-controls={listId}
          aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          placeholder="Start typing a city or town"
          value={text}
          onFocus={() => {
            ensureLoaded()
            setOpen(true)
          }}
          onChange={(e) => {
            setText(e.target.value)
            setOpen(true)
            setActive(-1)
            if (value) onChange(null)
          }}
          onBlur={() => {
            if (pressingList.current) pressingList.current = false
            else setOpen(false)
          }}
          onKeyDown={onKeyDown}
        />
        {value ? (
          <span className="city__code" aria-hidden="true">
            {value.cc}
          </span>
        ) : null}

        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="city__list"
          hidden={!showList}
          onPointerDown={(e) => {
            pressingList.current = true
            // Keeps focus in the input where the browser allows it (desktop).
            e.preventDefault()
          }}
          onPointerCancel={() => {
            pressingList.current = false
          }}
          onPointerLeave={(e) => {
            if (e.pointerType === 'mouse') pressingList.current = false
          }}
          onClick={() => {
            pressingList.current = false
            // A tap on a note rather than an option still let iOS take focus away.
            if (document.activeElement !== inputRef.current) setOpen(false)
          }}
        >
          {showList && load.state === 'loading' ? <li className="city__note">Loading places…</li> : null}
          {showList && load.state === 'failed' ? (
            <li className="city__note">Couldn’t load the list of places. You can still type the city in below.</li>
          ) : null}
          {showList && load.state === 'ready' && results.length === 0 ? (
            <li className="city__note">No place in our list starts with “{text.trim()}”.</li>
          ) : null}
          {results.map((c, i) => (
            <li key={c.id} className="city__option" {...optionProps(i)}>
              <span className="city__name">{c.name}</span>
              <span className="city__country">{c.country}</span>
              <span className="city__cc" aria-hidden="true">
                {c.cc}
              </span>
            </li>
          ))}
          {showList ? (
            <li className="city__option city__option--manual" {...optionProps(manualIndex)}>
              Not in the list? Enter it yourself
            </li>
          ) : null}
        </ul>
      </div>
      {hint ? (
        <p id={hintId} className="field__hint">
          {hint}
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

function ManualCityInput({
  label,
  marker,
  manual,
  onChange,
  onManualChange,
  hint,
  manualErrors = {},
  name,
  autoFocus,
}: Props & { manual: ManualCity; autoFocus: boolean }) {
  const id = useId()
  const nameRef = useRef<HTMLInputElement>(null)
  const hasError = Boolean(manualErrors.name || manualErrors.cc)
  const describe = (...ids: (string | false | undefined)[]) => ids.filter(Boolean).join(' ') || undefined

  // Moving into this mode came from the list; carry focus over so typing can continue.
  useEffect(() => {
    if (autoFocus) nameRef.current?.focus()
  }, [autoFocus])

  return (
    <fieldset className={`field city city--manual${hasError ? ' has-error' : ''}`}>
      <legend className="field__label">
        {marker}
        {label}
      </legend>
      <div className="city__manual">
        <input
          ref={nameRef}
          id={`${id}-name`}
          name={name}
          className="field__input"
          type="text"
          aria-label="City or town"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          maxLength={100}
          placeholder="City or town"
          value={manual.name}
          onChange={(e) => onManualChange({ ...manual, name: e.target.value })}
          aria-invalid={manualErrors.name ? true : undefined}
          aria-describedby={describe(hint && `${id}-hint`, manualErrors.name && `${id}-name-error`)}
        />
        <span className="select">
          <select
            className={`field__input${manual.cc ? '' : ' is-empty'}`}
            aria-label="Country"
            name={name ? `${name}-country` : undefined}
            value={manual.cc}
            onChange={(e) => onManualChange({ ...manual, cc: e.target.value })}
            aria-invalid={manualErrors.cc ? true : undefined}
            aria-describedby={manualErrors.cc ? `${id}-cc-error` : undefined}
          >
            <option value="">Country</option>
            {countries().map((c) => (
              <option key={c.cc} value={c.cc}>
                {c.name}
              </option>
            ))}
          </select>
        </span>
      </div>
      {hint ? (
        <p id={`${id}-hint`} className="field__hint">
          {hint}
        </p>
      ) : null}
      {manualErrors.name ? (
        <p id={`${id}-name-error`} className="field__error">
          {manualErrors.name}
        </p>
      ) : null}
      {manualErrors.cc ? (
        <p id={`${id}-cc-error`} className="field__error">
          {manualErrors.cc}
        </p>
      ) : null}
      <button
        type="button"
        className="city__switch"
        onClick={() => {
          onChange(null)
          onManualChange(null)
        }}
      >
        Back to the list
      </button>
    </fieldset>
  )
}
