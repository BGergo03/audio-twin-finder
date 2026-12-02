import { describe, expect, it } from 'vitest'
import { submissionSchema, type SubmissionInput } from './schema.ts'

const valid = (): SubmissionInput => ({
  me: { cityId: 3054643, cityName: 'Budapest', countryCode: 'HU', age: 25, sign: 'leo' },
  twin: { cityId: 2747891, cityName: 'Rotterdam', countryCode: 'NL', age: 24, sign: 'cancer', listenTime: 'afternoon', joined: '2017-09-01' },
  story: { artistA: 'Kanye West', artistB: 'girlhood', sharedSong: 'Danza Kuduro', sharedCount: 27 },
  contact: { platform: 'instagram', handle: '@someone' },
  turnstileToken: 'XXXX.DUMMY.TOKEN',
})

describe('submissionSchema', () => {
  it('accepts a full valid submission', () => {
    expect(submissionSchema.safeParse(valid()).success).toBe(true)
  })

  it('turns empty optional names into undefined', () => {
    const input = valid()
    input.story.sharedSong = '   '
    input.story.sharedGenre = ''
    const out = submissionSchema.parse(input)
    expect(out.story.sharedSong).toBeUndefined()
    expect(out.story.sharedGenre).toBeUndefined()
  })

  it('accepts a typed city without a list id', () => {
    const input = valid()
    delete input.me.cityId
    input.me.cityName = 'Kisbér'
    expect(submissionSchema.safeParse(input).success).toBe(true)
  })

  it('trims the contact handle', () => {
    const input = valid()
    input.contact.handle = '  @someone  '
    expect(submissionSchema.parse(input).contact.handle).toBe('@someone')
  })

  it.each<[string, (s: SubmissionInput) => void]>([
    ['age below 16', (s) => (s.me.age = 15)],
    ['age above 100', (s) => (s.twin.age = 101)],
    ['non-integer age', (s) => (s.me.age = 24.5)],
    ['bad city id', (s) => (s.me.cityId = 0)],
    ['empty city name', (s) => (s.me.cityName = '  ')],
    ['punctuation-only city name', (s) => (s.twin.cityName = '--')],
    ['lowercase country code', (s) => (s.me.countryCode = 'hu')],
    ['missing country', (s) => (s.twin.countryCode = '')],
    ['unknown sign', (s) => ((s.me as { sign: string }).sign = 'ophiuchus')],
    ['joined not first of month', (s) => (s.twin.joined = '2017-09-15')],
    ['joined before Spotify', (s) => (s.twin.joined = '2005-01-01')],
    ['joined in the future', (s) => (s.twin.joined = '2999-01-01')],
    ['empty artist', (s) => (s.story.artistA = '  ')],
    ['punctuation-only artist', (s) => (s.story.artistB = '!!!')],
    ['punctuation-only song', (s) => (s.story.sharedSong = '???')],
    ['shared count 0', (s) => (s.story.sharedCount = 0)],
    ['empty handle', (s) => (s.contact.handle = ' ')],
    ['handle too long', (s) => (s.contact.handle = 'x'.repeat(65))],
    ['missing turnstile token', (s) => (s.turnstileToken = '')],
  ])('rejects %s', (_label, mutate) => {
    const input = valid()
    mutate(input)
    expect(submissionSchema.safeParse(input).success).toBe(false)
  })
})
