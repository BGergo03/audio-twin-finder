import type { SubmissionInput } from '@shared/schema.ts'

type Issue = { path: string | (string | number)[]; message: string; code?: string }

export type SubmitResult =
  | { ok: true; token: string }
  | { ok: false; kind: 'validation'; issues: Issue[] }
  | { ok: false; kind: 'turnstile' | 'too_large' | 'server' | 'network' }

/** POSTs the form to the submit edge function and classifies the answer. */
export async function submitEntry(body: SubmissionInput): Promise<SubmitResult> {
  let res: Response
  try {
    res = await fetch(import.meta.env.VITE_SUBMIT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
  } catch {
    return { ok: false, kind: 'network' }
  }

  const data = (await res.json().catch(() => null)) as { token?: unknown; issues?: unknown } | null

  if (res.ok && typeof data?.token === 'string') return { ok: true, token: data.token }
  if (res.status === 400) return { ok: false, kind: 'validation', issues: Array.isArray(data?.issues) ? (data.issues as Issue[]) : [] }
  if (res.status === 403) return { ok: false, kind: 'turnstile' }
  if (res.status === 413) return { ok: false, kind: 'too_large' }
  return { ok: false, kind: 'server' }
}
