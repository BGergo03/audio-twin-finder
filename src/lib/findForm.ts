// State, validation and draft persistence for the /find form. Pure apart from sessionStorage.
import {
  CONTACT_PLATFORMS,
  LISTEN_TIMES,
  STAR_SIGNS,
  submissionSchema,
  type ContactPlatform,
  type ListenTime,
  type StarSign,
  type SubmissionInput,
} from '@shared/schema.ts'
import type { City } from './cities.ts'

/** A city typed by hand because it isn't in the list. */
export type ManualCity = { name: string; cc: string }

export type PersonState = {
  /** Picked from the list (list mode). */
  city: City | null
  /** Typed by hand; non-null means the field is in "enter it yourself" mode. */
  cityManual: ManualCity | null
  age: string
  sign: StarSign | ''
  listenTime: ListenTime | ''
  joinedMonth: string // "01".."12" or ""
  joinedYear: string // "2017" or ""
}

export type FormState = {
  me: PersonState
  twin: PersonState
  story: { artistA: string; artistB: string }
  contact: { platform: ContactPlatform | ''; handle: string }
}

/** Dotted schema path, e.g. "me.cityId", "story.artistA", "turnstileToken". */
export type FieldKey = string
export type FieldErrors = Partial<Record<FieldKey, string>>

const emptyPerson = (): PersonState => ({ city: null, cityManual: null, age: '', sign: '', listenTime: '', joinedMonth: '', joinedYear: '' })

export function emptyForm(): FormState {
  return {
    me: emptyPerson(),
    twin: emptyPerson(),
    story: { artistA: '', artistB: '' },
    contact: { platform: '', handle: '' },
  }
}

/** Month + year selects → "YYYY-MM-01". Both empty → undefined; one missing → an invalid value the schema rejects. */
export function joinedValue(month: string, year: string): string | undefined {
  if (!month && !year) return undefined
  return `${year || 'yyyy'}-${month || 'mm'}-01`
}

const numberOrUndefined = (s: string) => (s.trim() === '' ? undefined : Number(s))

function cityInput(p: PersonState) {
  if (p.cityManual) return { cityName: p.cityManual.name, countryCode: p.cityManual.cc || undefined }
  if (p.city) return { cityId: p.city.id, cityName: p.city.name, countryCode: p.city.cc }
  return {}
}

function personInput(p: PersonState) {
  return {
    ...cityInput(p),
    age: numberOrUndefined(p.age),
    sign: p.sign || undefined,
    listenTime: p.listenTime || undefined,
    joined: joinedValue(p.joinedMonth, p.joinedYear),
  }
}

/** The request body the submit function expects (raw; the schema decides what's valid). */
export function toSubmission(state: FormState, turnstileToken: string | null): SubmissionInput {
  return {
    me: personInput(state.me),
    twin: personInput(state.twin),
    story: {
      artistA: state.story.artistA,
      artistB: state.story.artistB,
    },
    contact: { platform: state.contact.platform || undefined, handle: state.contact.handle },
    turnstileToken: turnstileToken ?? '',
  } as SubmissionInput
}

// Plain-language messages for "nothing chosen yet", where zod's own wording is technical.
const MISSING: Record<string, string> = {
  cityId: 'Pick a city from the list',
  cityName: 'Type the city or town',
  countryCode: 'Pick a country',
  age: 'Enter an age',
  sign: 'Pick a star sign',
  listenTime: 'Pick when they usually listen',
  joined: 'Pick a month and year',
  artistA: 'Copy the first artist from your card',
  artistB: 'Copy the second artist from your card',
  platform: 'Pick where your twin can reach you',
  handle: 'Enter your handle',
  turnstileToken: 'Tick the box to show you’re not a bot',
}

/** Client zod issues carry an array path; the submit function sends it joined ("contact.handle"). */
type IssueLike = { path: PropertyKey[] | string; message: string; code?: string }

export function issuesToErrors(issues: readonly IssueLike[]): FieldErrors {
  const errors: FieldErrors = {}
  for (const issue of issues) {
    const parts = typeof issue.path === 'string' ? issue.path.split('.') : issue.path.map(String)
    const key = parts.join('.')
    if (!key || errors[key]) continue
    const leaf = parts[parts.length - 1]
    const generic =
      issue.code === 'invalid_type' ||
      issue.code === 'invalid_value' ||
      issue.code === 'invalid_enum_value' ||
      issue.message === 'Required'
    errors[key] = generic && MISSING[leaf] ? MISSING[leaf] : issue.message
  }
  return errors
}

export function validate(state: FormState, turnstileToken: string | null): FieldErrors {
  const result = submissionSchema.safeParse(toSubmission(state, turnstileToken))
  return result.success ? {} : issuesToErrors(result.error.issues)
}

/** Field keys in the order they appear on the page, so focus lands on the first problem. */
export const FIELD_ORDER: FieldKey[] = [
  ...(['me', 'twin'] as const).flatMap((who) => ['cityName', 'countryCode', 'age', 'sign', 'listenTime', 'joined'].map((f) => `${who}.${f}`)),
  'story.artistA',
  'story.artistB',
  'contact.platform',
  'contact.handle',
  'turnstileToken',
]

export function firstErrorKey(errors: FieldErrors): FieldKey | undefined {
  return FIELD_ORDER.find((k) => errors[k]) ?? Object.keys(errors)[0]
}

// ─── Draft (sessionStorage: survives a reload, not a closed tab) ─────────────

const DRAFT_KEY = 'audiotwin.draft'

const oneOf = <T extends string>(list: readonly T[], v: unknown): T | '' =>
  typeof v === 'string' && (list as readonly string[]).includes(v) ? (v as T) : ''
const str = (v: unknown, max = 200) => (typeof v === 'string' ? v.slice(0, max) : '')

function readCity(v: unknown): City | null {
  if (!v || typeof v !== 'object') return null
  const c = v as Record<string, unknown>
  return typeof c.id === 'number' && typeof c.name === 'string' && typeof c.cc === 'string' && typeof c.country === 'string'
    ? { id: c.id, name: c.name, cc: c.cc, country: c.country }
    : null
}

function readManual(v: unknown): ManualCity | null {
  if (!v || typeof v !== 'object') return null
  const m = v as Record<string, unknown>
  return { name: str(m.name, 100), cc: typeof m.cc === 'string' && /^[A-Z]{2}$/.test(m.cc) ? m.cc : '' }
}

function readPerson(v: unknown): PersonState {
  const p = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>
  return {
    city: readCity(p.city),
    cityManual: readManual(p.cityManual),
    age: str(p.age, 3),
    sign: oneOf(STAR_SIGNS, p.sign),
    listenTime: oneOf(LISTEN_TIMES, p.listenTime),
    joinedMonth: str(p.joinedMonth, 2),
    joinedYear: str(p.joinedYear, 4),
  }
}

/** Parses a stored draft defensively: anything unrecognised falls back to empty. */
export function parseDraft(raw: string | null): FormState | null {
  if (!raw) return null
  try {
    const d = JSON.parse(raw) as Record<string, unknown>
    if (!d || typeof d !== 'object') return null
    const story = (d.story ?? {}) as Record<string, unknown>
    const contact = (d.contact ?? {}) as Record<string, unknown>
    return {
      me: readPerson(d.me),
      twin: readPerson(d.twin),
      story: {
        artistA: str(story.artistA),
        artistB: str(story.artistB),
      },
      contact: { platform: oneOf(CONTACT_PLATFORMS, contact.platform), handle: str(contact.handle, 64) },
    }
  } catch {
    return null
  }
}

export function loadDraft(): FormState {
  try {
    return parseDraft(sessionStorage.getItem(DRAFT_KEY)) ?? emptyForm()
  } catch {
    return emptyForm()
  }
}

export function saveDraft(state: FormState) {
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(state))
  } catch {
    // Storage blocked or full: the form still works, it just won't survive a reload.
  }
}

export function clearDraft() {
  try {
    sessionStorage.removeItem(DRAFT_KEY)
  } catch {
    // ignore
  }
}
