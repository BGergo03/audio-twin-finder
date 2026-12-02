import type { ContactPlatform } from '@shared/schema.ts'

// Pure helpers for printing a ticket: no network, so they're unit-testable.

export const PLATFORM_LABELS: Record<ContactPlatform, string> = {
  instagram: 'Instagram',
  x: 'X',
  threads: 'Threads',
  tiktok: 'TikTok',
  discord: 'Discord',
  snapchat: 'Snapchat',
  other: 'Other',
}

const PROFILE_BASE: Partial<Record<ContactPlatform, (h: string) => string>> = {
  instagram: (h) => `https://www.instagram.com/${h}/`,
  x: (h) => `https://x.com/${h}`,
  threads: (h) => `https://www.threads.com/@${h}`,
  tiktok: (h) => `https://www.tiktok.com/@${h}`,
  snapchat: (h) => `https://www.snapchat.com/add/${h}`,
}

/**
 * A profile link for platforms with public profile URLs. Strips a leading @ and gives up
 * (null) when the handle isn't a plain username, so odd input is shown as text instead.
 */
export function profileUrl(platform: ContactPlatform, handle: string): string | null {
  const build = PROFILE_BASE[platform]
  if (!build) return null
  const h = handle.trim().replace(/^@+/, '')
  if (!/^[A-Za-z0-9._-]{1,64}$/.test(h)) return null
  return build(h)
}

/** "Nº 041 722": a printed ticket number derived from the token's hash, so it never reveals the token. */
export async function ticketSerial(token: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token))
  const b = new Uint8Array(digest)
  const n = ((b[0] << 16) | (b[1] << 8) | b[2]) % 1_000_000
  const s = String(n).padStart(6, '0')
  return `Nº ${s.slice(0, 3)} ${s.slice(3)}`
}

/** Stored names are normalized lowercase ("sao paulo"); print them in title case. */
export function titleCase(s: string): string {
  return s.replace(/(^|\s)(\p{L})/gu, (_, sep: string, ch: string) => sep + ch.toUpperCase())
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2017-09-01" → "Sep 2017". */
export function monthYear(date: string): string {
  const [y, m] = date.split('-')
  const name = MONTHS[Number(m) - 1]
  return name ? `${name} ${y}` : date
}
