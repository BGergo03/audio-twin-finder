import { describe, expect, it } from 'vitest'
import { emptyForm, firstErrorKey, joinedValue, parseDraft, toSubmission, validate, type FormState } from './findForm.ts'

const rotterdam = { id: 2747891, name: 'Rotterdam', cc: 'NL', country: 'Netherlands' }
const budapest = { id: 3054643, name: 'Budapest', cc: 'HU', country: 'Hungary' }

function filled(): FormState {
  return {
    me: { city: budapest, cityManual: null, age: '25', sign: 'leo', listenTime: '', joinedMonth: '', joinedYear: '' },
    twin: { city: rotterdam, cityManual: null, age: '24', sign: 'cancer', listenTime: 'afternoon', joinedMonth: '09', joinedYear: '2017' },
    story: { artistA: 'Kanye West', artistB: 'girlhood' },
    contact: { platform: 'instagram', handle: '@me' },
  }
}

describe('joinedValue', () => {
  it('produces YYYY-MM-01', () => expect(joinedValue('09', '2017')).toBe('2017-09-01'))
  it('is undefined when both are empty', () => expect(joinedValue('', '')).toBeUndefined())
  it('is invalid when only one is picked', () => {
    expect(joinedValue('09', '')).not.toMatch(/^\d{4}-(0[1-9]|1[0-2])-01$/)
    expect(joinedValue('', '2017')).not.toMatch(/^\d{4}-(0[1-9]|1[0-2])-01$/)
  })
})

describe('validate', () => {
  it('accepts a complete form', () => expect(validate(filled(), 'tok')).toEqual({}))

  it('builds the request body the function expects', () => {
    const body = toSubmission(filled(), 'tok')
    expect(body.twin).toEqual({ cityId: rotterdam.id, cityName: 'Rotterdam', countryCode: 'NL', age: 24, sign: 'cancer', listenTime: 'afternoon', joined: '2017-09-01' })
    expect(body.me.listenTime).toBeUndefined()
    expect(body.me.joined).toBeUndefined()
    expect(body.story).toEqual({ artistA: 'Kanye West', artistB: 'girlhood' })
  })

  it('names every missing required field in plain words', () => {
    const errors = validate(emptyForm(), null)
    expect(errors['me.cityName']).toBe('Type the city or town')
    expect(errors['me.countryCode']).toBe('Pick a country')
    expect(errors['me.age']).toBe('Enter an age')
    expect(errors['twin.listenTime']).toBe('Pick when they usually listen')
    expect(errors['twin.joined']).toBe('Pick a month and year')
    expect(errors['story.artistA']).toBe('Copy the first artist from your card')
    expect(errors['contact.platform']).toBe('Pick where your twin can reach you')
    expect(errors['contact.handle']).toBe('Enter your handle')
    expect(errors.turnstileToken).toBeDefined()
    expect(errors['me.listenTime']).toBeUndefined() // optional
    expect(firstErrorKey(errors)).toBe('me.cityName')
  })

  it('sends a typed city by name and country, without an id', () => {
    const f = filled()
    f.twin.city = null
    f.twin.cityManual = { name: 'Kisbér', cc: 'HU' }
    expect(validate(f, 'tok')).toEqual({})
    const twin = toSubmission(f, 'tok').twin
    expect(twin.cityId).toBeUndefined()
    expect(twin).toMatchObject({ cityName: 'Kisbér', countryCode: 'HU' })
  })

  it('asks for the country of a typed city', () => {
    const f = filled()
    f.me.cityManual = { name: 'Kisbér', cc: '' }
    expect(validate(f, 'tok')['me.countryCode']).toBe('Pick a country')
  })

  it('flags a half-picked optional join date', () => {
    const f = filled()
    f.me.joinedMonth = '03'
    expect(validate(f, 'tok')['me.joined']).toBe('Pick a month and year')
  })

  it('keeps range messages from the schema', () => {
    const f = filled()
    f.twin.age = '9'
    const errors = validate(f, 'tok')
    expect(errors['twin.age']).toBe('Must be at least 16')
  })
})

describe('parseDraft', () => {
  it('round-trips a saved form', () => expect(parseDraft(JSON.stringify(filled()))).toEqual(filled()))
  it('drops junk instead of trusting it', () => {
    const d = parseDraft(JSON.stringify({ me: { city: { id: 'x' }, sign: 'dragon', age: 25 }, contact: { platform: 'myspace' } }))
    expect(d?.me.city).toBeNull()
    expect(d?.me.sign).toBe('')
    expect(d?.me.age).toBe('')
    expect(d?.contact.platform).toBe('')
  })
  it('returns null on bad JSON', () => expect(parseDraft('{')).toBeNull())
})

describe('issuesToErrors', () => {
  it('reads the joined string paths the submit function sends', async () => {
    const { issuesToErrors } = await import('./findForm.ts')
    expect(issuesToErrors([{ path: 'contact.handle', message: 'Max 64 characters' }])).toEqual({
      'contact.handle': 'Max 64 characters',
    })
  })
})
