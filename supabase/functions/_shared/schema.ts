// Shared by the browser (Vite, zod from npm) and the edge function (Deno, zod mapped in deno.json).
// Validates RAW user input; the edge function normalizes text fields before inserting.
import { z } from 'zod'
import { normalizeText } from './normalize.ts'

// Must match the Postgres enums in supabase/migrations/0001_init.sql.
export const STAR_SIGNS = [
  'aries',
  'taurus',
  'gemini',
  'cancer',
  'leo',
  'virgo',
  'libra',
  'scorpio',
  'sagittarius',
  'capricorn',
  'aquarius',
  'pisces',
] as const
export const LISTEN_TIMES = ['morning', 'afternoon', 'evening', 'night'] as const
export const CONTACT_PLATFORMS = ['instagram', 'x', 'threads', 'tiktok', 'discord', 'snapchat', 'other'] as const

export type StarSign = (typeof STAR_SIGNS)[number]
export type ListenTime = (typeof LISTEN_TIMES)[number]
export type ContactPlatform = (typeof CONTACT_PLATFORMS)[number]

const SPOTIFY_LAUNCH_YEAR = 2006

/** "YYYY-MM-01", between Spotify's launch and the current month. */
const joinedMonth = z
  .string()
  .regex(/^\d{4}-(0[1-9]|1[0-2])-01$/, 'Pick a month and year')
  .refine((v) => {
    const year = Number(v.slice(0, 4))
    const now = new Date()
    const current = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}-01`
    return year >= SPOTIFY_LAUNCH_YEAR && v <= current
  }, 'That date is out of range')

/** GeoNames id: present when the city was picked from the list, absent when typed in by hand. */
const cityId = z.number().int().positive('Pick a city from the list').optional()
/** Always sent (from the list, or typed): lets a typed city still match a listed one by name. */
const cityName = z
  .string()
  .trim()
  .min(1, 'Required')
  .max(100, 'Too long')
  .refine((v) => normalizeText(v).length > 0, 'Needs at least one letter')
const countryCode = z.string().regex(/^[A-Z]{2}$/, 'Pick a country')
const age = z.number().int().min(16, 'Must be at least 16').max(100, 'Must be at most 100')

/** Required name (artist/song/genre) that still has content after normalization. */
const name = z
  .string()
  .trim()
  .min(1, 'Required')
  .max(200, 'Too long')
  .refine((v) => normalizeText(v).length > 0, 'Needs at least one letter or number')

/** Optional name: empty string counts as "not filled". */
const optionalName = z
  .string()
  .trim()
  .max(200, 'Too long')
  .refine((v) => v === '' || normalizeText(v).length > 0, 'Needs at least one letter or number')
  .optional()
  .transform((v) => v || undefined)

export const submissionSchema = z.object({
  me: z.object({
    cityId,
    cityName,
    countryCode,
    age,
    sign: z.enum(STAR_SIGNS),
    listenTime: z.enum(LISTEN_TIMES).optional(),
    joined: joinedMonth.optional(),
  }),
  twin: z.object({
    cityId,
    cityName,
    countryCode,
    age,
    sign: z.enum(STAR_SIGNS),
    listenTime: z.enum(LISTEN_TIMES),
    joined: joinedMonth,
  }),
  story: z.object({
    artistA: name,
    artistB: name,
    sharedSong: optionalName,
    sharedGenre: optionalName,
    sharedCount: z.number().int().min(1).max(500).optional(),
  }),
  contact: z.object({
    platform: z.enum(CONTACT_PLATFORMS),
    handle: z.string().trim().min(1, 'Required').max(64, 'Max 64 characters'),
  }),
  turnstileToken: z.string().min(1, 'Please complete the check').max(2048),
})

/** What the form produces (before validation transforms). */
export type SubmissionInput = z.input<typeof submissionSchema>
/** What passes validation. */
export type Submission = z.output<typeof submissionSchema>
