import { describe, expect, it } from 'vitest'
import { normalizeText } from './normalize.ts'

describe('normalizeText', () => {
  it.each([
    ['Danza Kuduro (feat. Lucenzo)', 'danza kuduro'],
    ['danza kuduro feat lucenzo', 'danza kuduro'],
    ['Danza Kuduro ft. Lucenzo', 'danza kuduro'],
    ['Song (with Someone)', 'song'],
    ['Beyoncé', 'beyonce'],
    ['girlhood', 'girlhood'],
    ['Kanye West', 'kanye west'],
    ['Here Comes the Sun - Remastered 2009', 'here comes the sun'],
    ['Song - Live at Wembley', 'song'],
    ['Song [Live]', 'song'],
    ['Song [Remastered]', 'song'],
    ['  Lots   of\tspace  ', 'lots of space'],
    ['AC/DC', 'ac dc'],
    ["Don't Stop Believin'", 'dont stop believin'],
    ['Simon & Garfunkel', 'simon and garfunkel'],
    ['Sigur Rós', 'sigur ros'],
    ['Motörhead', 'motorhead'],
    ['P!nk', 'p nk'],
    ['Dancing with Myself', 'dancing with myself'],
    ['Bohemian Rhapsody', 'bohemian rhapsody'],
    ['Up - Down', 'up down'],
    ['[Untitled]', 'untitled'],
    ['宇多田ヒカル', '宇多田ヒカル'],
    ['Кино', 'кино'],
  ])('%s -> %s', (input, expected) => {
    expect(normalizeText(input)).toBe(expected)
  })

  it('is idempotent', () => {
    for (const s of ['Danza Kuduro (feat. Lucenzo)', 'Beyoncé', 'AC/DC', 'Song - Remastered 2011']) {
      expect(normalizeText(normalizeText(s))).toBe(normalizeText(s))
    }
  })
})
