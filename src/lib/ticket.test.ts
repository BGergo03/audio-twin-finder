import { describe, expect, it } from 'vitest'
import { monthYear, profileUrl, ticketSerial, titleCase } from './ticket.ts'

describe('profileUrl', () => {
  it('builds profile links and strips a leading @', () => {
    expect(profileUrl('instagram', '@s1_alice')).toBe('https://www.instagram.com/s1_alice/')
    expect(profileUrl('x', 'bob')).toBe('https://x.com/bob')
    expect(profileUrl('threads', '@a.b')).toBe('https://www.threads.com/@a.b')
    expect(profileUrl('tiktok', ' @c ')).toBe('https://www.tiktok.com/@c')
    expect(profileUrl('snapchat', 'd-e')).toBe('https://www.snapchat.com/add/d-e')
  })

  it('has no link for discord and other', () => {
    expect(profileUrl('discord', 'bob')).toBeNull()
    expect(profileUrl('other', 'Bluesky: @a.bsky.social')).toBeNull()
  })

  it('falls back to plain text when the handle is not a bare username', () => {
    expect(profileUrl('instagram', 'my name')).toBeNull()
    expect(profileUrl('x', 'https://x.com/bob')).toBeNull()
    expect(profileUrl('x', '@')).toBeNull()
  })
})

describe('ticketSerial', () => {
  it('is stable, six digits, grouped in threes', async () => {
    const a = await ticketSerial('tok-1a')
    expect(a).toMatch(/^Nº \d{3} \d{3}$/)
    expect(await ticketSerial('tok-1a')).toBe(a)
    expect(await ticketSerial('tok-1b')).not.toBe(a)
  })
})

describe('formatting', () => {
  it('title-cases normalized city names', () => {
    expect(titleCase('sao paulo')).toBe('Sao Paulo')
    expect(titleCase('new  york')).toBe('New  York')
  })

  it('prints month and year', () => {
    expect(monthYear('2017-09-01')).toBe('Sep 2017')
  })
})
