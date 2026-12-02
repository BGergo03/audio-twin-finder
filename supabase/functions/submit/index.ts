// POST /functions/v1/submit
// Validates a submission, verifies Turnstile, stores it, and returns the secret token.
// The raw token is never stored: only its SHA-256 (matching get_status/delete_entry in SQL).
//
// Env (set with `supabase secrets set`):
//   SB_SECRET_KEY     Supabase secret key (sb_secret_...), bypasses RLS for the insert
//   TURNSTILE_SECRET  Cloudflare Turnstile secret
//   ALLOWED_ORIGINS   comma-separated, e.g. "https://example.fyi,http://localhost:5173"
//   TURNSTILE_HOSTNAMES  comma-separated hostnames the widget may be solved on, e.g. "example.fyi"
//                        (locally: "localhost"; never put localhost in the production value)
// SUPABASE_URL is injected by Supabase.
import { createClient } from '@supabase/supabase-js'
import { normalizeText } from '../_shared/normalize.ts'
import { type Submission, submissionSchema } from '../_shared/schema.ts'

const MAX_BODY_BYTES = 16 * 1024
const TURNSTILE_VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SECRET_KEY = Deno.env.get('SB_SECRET_KEY') ?? ''
const TURNSTILE_SECRET = Deno.env.get('TURNSTILE_SECRET') ?? ''
const TURNSTILE_ACTION = 'submit' // must match `action` in src/components/Turnstile.tsx
// Cloudflare's test secrets (1x…AA pass, 2x…AA fail) answer with a placeholder hostname and no action,
// so local dev with them skips those two checks. A real secret always gets the full check.
const TURNSTILE_IS_TEST_SECRET = /^[123]x0{33}AA$/.test(TURNSTILE_SECRET)
const TURNSTILE_HOSTNAMES = new Set(
  (Deno.env.get('TURNSTILE_HOSTNAMES') ?? '')
    .split(',')
    .map((h) => h.trim())
    .filter(Boolean),
)
const ALLOWED_ORIGINS = new Set(
  (Deno.env.get('ALLOWED_ORIGINS') ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean),
)

const db = createClient(SUPABASE_URL, SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})

// ─── HTTP helpers ──────────────────────────────────────────────────────────

function corsHeaders(origin: string | null): Record<string, string> {
  const headers: Record<string, string> = { Vary: 'Origin' }
  if (origin && ALLOWED_ORIGINS.has(origin)) {
    headers['Access-Control-Allow-Origin'] = origin
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS'
    headers['Access-Control-Allow-Headers'] = 'Content-Type'
    headers['Access-Control-Max-Age'] = '86400'
  }
  return headers
}

function json(status: number, body: unknown, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(origin), 'Content-Type': 'application/json' },
  })
}

// ─── Token ─────────────────────────────────────────────────────────────────

function base64url(bytes: Uint8Array): string {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '')
}

/** 32 random bytes as base64url (43 chars). */
function newToken(): string {
  return base64url(crypto.getRandomValues(new Uint8Array(32)))
}

/** SHA-256 of the token's UTF-8 bytes, as a Postgres bytea hex literal ("\x…"). */
async function tokenHashLiteral(token: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token)))
  return '\\x' + Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('')
}

// ─── Turnstile ─────────────────────────────────────────────────────────────

async function verifyTurnstile(token: string, ip: string | null): Promise<boolean> {
  const form = new FormData()
  form.append('secret', TURNSTILE_SECRET)
  form.append('response', token)
  if (ip) form.append('remoteip', ip)
  try {
    const res = await fetch(TURNSTILE_VERIFY_URL, {
      method: 'POST',
      body: form,
      signal: AbortSignal.timeout(10_000),
    })
    if (!res.ok) throw new Error(`siteverify ${res.status}`)
    const data = (await res.json()) as {
      success?: boolean
      action?: string
      hostname?: string
      'error-codes'?: string[]
    }
    // A valid token is not enough: it must come from our form, solved on our own site.
    const ok =
      data.success === true &&
      (TURNSTILE_IS_TEST_SECRET ||
        (data.action === TURNSTILE_ACTION && TURNSTILE_HOSTNAMES.has(data.hostname ?? '')))
    if (!ok) console.warn('turnstile rejected', data['error-codes'], data.action, data.hostname)
    return ok
  } catch (err) {
    console.error('turnstile verify failed', err)
    return false
  }
}

function clientIp(req: Request): string | null {
  return req.headers.get('cf-connecting-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? null
}

// ─── Row mapping ───────────────────────────────────────────────────────────

function toRow(s: Submission, tokenHash: string) {
  return {
    token_hash: tokenHash,

    my_city_id: s.me.cityId ?? null,
    my_city_name: normalizeText(s.me.cityName),
    my_city_cc: s.me.countryCode,
    my_age: s.me.age,
    my_sign: s.me.sign,
    my_listen_time: s.me.listenTime ?? null,
    my_joined: s.me.joined ?? null,

    twin_city_id: s.twin.cityId ?? null,
    twin_city_name: normalizeText(s.twin.cityName),
    twin_city_cc: s.twin.countryCode,
    twin_age: s.twin.age,
    twin_sign: s.twin.sign,
    twin_listen_time: s.twin.listenTime,
    twin_joined: s.twin.joined,

    artist_a: normalizeText(s.story.artistA),
    artist_b: normalizeText(s.story.artistB),
    shared_song: s.story.sharedSong ? normalizeText(s.story.sharedSong) : null,
    shared_genre: s.story.sharedGenre ? normalizeText(s.story.sharedGenre) : null,
    shared_count: s.story.sharedCount ?? null,

    contact_platform: s.contact.platform,
    contact_handle: s.contact.handle,
  }
}

// ─── Handler ───────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  const origin = req.headers.get('origin')
  // Browsers always send Origin on cross-origin POSTs; reject unknown sites.
  // Requests without Origin (curl, tests) still need a valid Turnstile token.
  if (origin && !ALLOWED_ORIGINS.has(origin)) {
    return json(403, { error: 'origin_not_allowed' }, null)
  }

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(origin) })
  }
  if (req.method !== 'POST') {
    return json(405, { error: 'method_not_allowed' }, origin)
  }

  if (!SUPABASE_URL || !SECRET_KEY || !TURNSTILE_SECRET || (TURNSTILE_HOSTNAMES.size === 0 && !TURNSTILE_IS_TEST_SECRET)) {
    console.error('submit: missing SUPABASE_URL, SB_SECRET_KEY, TURNSTILE_SECRET or TURNSTILE_HOSTNAMES')
    return json(500, { error: 'server_misconfigured' }, origin)
  }

  const raw = await req.text()
  if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
    return json(413, { error: 'body_too_large' }, origin)
  }

  let body: unknown
  try {
    body = JSON.parse(raw)
  } catch {
    return json(400, { error: 'invalid_json' }, origin)
  }

  const parsed = submissionSchema.safeParse(body)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message }))
    return json(400, { error: 'validation_failed', issues }, origin)
  }

  // Validate first (free), then spend the single-use Turnstile token.
  if (!(await verifyTurnstile(parsed.data.turnstileToken, clientIp(req)))) {
    return json(403, { error: 'turnstile_failed' }, origin)
  }

  const token = newToken()
  const { error } = await db.from('entries').insert(toRow(parsed.data, await tokenHashLiteral(token)))
  if (error) {
    console.error('submit: insert failed', error.code, error.message)
    return json(500, { error: 'insert_failed' }, origin)
  }

  return json(200, { token }, origin)
})
