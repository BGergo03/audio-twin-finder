import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildIndex, fold, searchCities, type CityRow } from './cities.ts'

const rows = JSON.parse(readFileSync(new URL('../../public/cities.json', import.meta.url), 'utf8')) as CityRow[]
const index = buildIndex(rows)
const first = (q: string) => searchCities(index, q)[0]

describe('fold', () => {
  it('strips accents, case and punctuation', () => {
    expect(fold('  São Paulo ')).toBe('sao paulo')
    expect(fold('Kraków')).toBe('krakow')
    expect(fold("N'Djamena")).toBe('n djamena')
  })
})

describe('searchCities', () => {
  it('finds the obvious city first', () => {
    expect(first('rott')).toMatchObject({ name: 'Rotterdam', cc: 'NL' })
    expect(first('sao')).toMatchObject({ name: 'São Paulo', cc: 'BR' })
    expect(first('São')).toMatchObject({ name: 'São Paulo', cc: 'BR' })
    expect(first('bud')).toMatchObject({ name: 'Budapest', cc: 'HU' })
  })

  it('matches later words, biggest place first', () => {
    expect(first('york')).toMatchObject({ name: 'New York City', cc: 'US' })
  })

  it('finds small towns too (GeoNames cities1000)', () => {
    expect(searchCities(index, 'bled').map((c) => c.cc)).toContain('SI')
  })

  it('returns at most 8 and nothing for an empty query', () => {
    expect(searchCities(index, 'a')).toHaveLength(8)
    expect(searchCities(index, '  ')).toEqual([])
  })

  it('names the country in English', () => {
    expect(first('rott')?.country).toBe('Netherlands')
  })
})
