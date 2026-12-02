import { useId, type InputHTMLAttributes, type ReactNode } from 'react'

/** The numbered callout that ties a field to the same mark on the card example. */
export function Callout({ n }: { n: number }) {
  return (
    <span className="callout" aria-hidden="true">
      {n}
    </span>
  )
}

function describedBy(...ids: unknown[]) {
  return ids.filter((x): x is string => typeof x === 'string' && x !== '').join(' ') || undefined
}

function Messages({ hint, hintId, error, errorId }: { hint?: ReactNode; hintId: string; error?: string; errorId: string }) {
  return (
    <>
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
    </>
  )
}

type TextFieldProps = {
  label: ReactNode
  value: string
  onChange: (v: string) => void
  onBlur?: () => void
  hint?: ReactNode
  error?: string
  /** Visible label hidden, e.g. when a sentence around the input labels it. */
  hideLabel?: boolean
  className?: string
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'onBlur' | 'className'>

export function TextField({ label, value, onChange, onBlur, hint, error, hideLabel, className, ...rest }: TextFieldProps) {
  const id = useId()
  return (
    <div className={['field', error ? 'has-error' : '', className].filter(Boolean).join(' ')}>
      <label className={hideLabel ? 'visually-hidden' : 'field__label'} htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        className="field__input"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(hint && `${id}-hint`, error && `${id}-error`)}
        {...rest}
      />
      <Messages hint={hint} hintId={`${id}-hint`} error={error} errorId={`${id}-error`} />
    </div>
  )
}

type Option = { value: string; label: string }

type SelectFieldProps = {
  label: ReactNode
  value: string
  onChange: (v: string) => void
  onBlur?: () => void
  options: Option[]
  placeholder: string
  hint?: ReactNode
  error?: string
  name?: string
  className?: string
}

export function SelectField({ label, value, onChange, onBlur, options, placeholder, hint, error, name, className }: SelectFieldProps) {
  const id = useId()
  return (
    <div className={['field', error ? 'has-error' : '', className].filter(Boolean).join(' ')}>
      <label className="field__label" htmlFor={id}>
        {label}
      </label>
      <span className="select">
        <select
          id={id}
          name={name}
          className={`field__input${value ? '' : ' is-empty'}`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={onBlur}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(hint && `${id}-hint`, error && `${id}-error`)}
        >
          <option value="">{placeholder}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </span>
      <Messages hint={hint} hintId={`${id}-hint`} error={error} errorId={`${id}-error`} />
    </div>
  )
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const FIRST_YEAR = 2006 // Spotify launched in 2006
const THIS_YEAR = new Date().getFullYear()
const YEARS = Array.from({ length: THIS_YEAR - FIRST_YEAR + 1 }, (_, i) => String(THIS_YEAR - i))

type MonthYearProps = {
  legend: ReactNode
  month: string
  year: string
  onChange: (month: string, year: string) => void
  onBlur?: () => void
  hint?: ReactNode
  error?: string
  name: string
}

/** Two native selects that together produce "YYYY-MM-01" (see joinedValue). */
export function MonthYearField({ legend, month, year, onChange, onBlur, hint, error, name }: MonthYearProps) {
  const id = useId()
  const describe = describedBy(hint && `${id}-hint`, error && `${id}-error`)
  return (
    <fieldset className={`field monthyear${error ? ' has-error' : ''}`} aria-describedby={describe}>
      <legend className="field__label">{legend}</legend>
      <div className="monthyear__pair">
        <span className="select">
          <select
            name={`${name}-month`}
            aria-label="Month"
            className={`field__input${month ? '' : ' is-empty'}`}
            value={month}
            onChange={(e) => onChange(e.target.value, year)}
            onBlur={onBlur}
            aria-invalid={error ? true : undefined}
          >
            <option value="">Month</option>
            {MONTHS.map((m, i) => (
              <option key={m} value={String(i + 1).padStart(2, '0')}>
                {m}
              </option>
            ))}
          </select>
        </span>
        <span className="select">
          <select
            name={`${name}-year`}
            aria-label="Year"
            className={`field__input${year ? '' : ' is-empty'}`}
            value={year}
            onChange={(e) => onChange(month, e.target.value)}
            onBlur={onBlur}
            aria-invalid={error ? true : undefined}
          >
            <option value="">Year</option>
            {YEARS.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </span>
      </div>
      <Messages hint={hint} hintId={`${id}-hint`} error={error} errorId={`${id}-error`} />
    </fieldset>
  )
}

type ChoiceProps = {
  legend: ReactNode
  name: string
  value: string
  onChange: (v: string) => void
  options: Option[]
  hint?: ReactNode
  error?: string
  className?: string
}

/** A radio group drawn as small stubs; the checked stub takes the panel's ink. */
export function ChoiceField({ legend, name, value, onChange, options, hint, error, className }: ChoiceProps) {
  const id = useId()
  return (
    <fieldset
      className={['field', 'choices', error ? 'has-error' : '', className].filter(Boolean).join(' ')}
      aria-describedby={describedBy(hint && `${id}-hint`, error && `${id}-error`)}
    >
      <legend className="field__label">{legend}</legend>
      <div className="choices__row">
        {options.map((o) => (
          <label key={o.value} className="choice">
            <input
              type="radio"
              className="choice__input"
              name={name}
              value={o.value}
              checked={value === o.value}
              onChange={() => onChange(o.value)}
              aria-invalid={error ? true : undefined}
            />
            <span className="choice__face">{o.label}</span>
          </label>
        ))}
      </div>
      <Messages hint={hint} hintId={`${id}-hint`} error={error} errorId={`${id}-error`} />
    </fieldset>
  )
}
