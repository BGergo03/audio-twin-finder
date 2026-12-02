import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | undefined

export function supabase(): SupabaseClient {
  client ??= createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
  return client
}

export type Stats = { waiting: number; reunited: number }

export async function getStats(): Promise<Stats> {
  const { data, error } = await supabase().rpc('get_stats')
  if (error) throw error
  return data as Stats
}
