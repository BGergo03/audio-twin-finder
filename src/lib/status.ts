import type { ContactPlatform, ListenTime, StarSign } from '@shared/schema.ts'
import { supabase } from './supabase.ts'

/** The caller's own row as get_status returns it (everything except id and token_hash). */
export type Entry = {
  created_at: string
  my_city_id: number | null
  my_city_name: string | null
  my_city_cc: string | null
  my_age: number
  my_sign: StarSign
  my_listen_time: ListenTime | null
  my_joined: string | null
  twin_city_id: number | null
  twin_city_name: string | null
  twin_city_cc: string | null
  twin_age: number
  twin_sign: StarSign
  twin_listen_time: ListenTime
  twin_joined: string
  artist_a: string
  artist_b: string
  contact_platform: ContactPlatform
  contact_handle: string
}

export type Match = { platform: ContactPlatform; handle: string; created_at: string }

export type TicketStatus = {
  entry: Entry
  status: 'matched' | 'wanted' | 'waiting'
  matches: Match[]
  wanted_count: number
}

/** null: no entry has this token (never existed, or deleted). Throws on network/server errors. */
export async function getStatus(token: string): Promise<TicketStatus | null> {
  const { data, error } = await supabase().rpc('get_status', { p_token: token })
  if (error) throw error
  return (data as TicketStatus | null) ?? null
}

/** true when a row was deleted, false when there was nothing to delete. */
export async function deleteEntry(token: string): Promise<boolean> {
  const { data, error } = await supabase().rpc('delete_entry', { p_token: token })
  if (error) throw error
  return data === true
}
