// City data: GeoNames cities1000 (CC BY 4.0), built by scripts/build-cities.ts.
// Row: [id, name, asciiname ("" when same as name), countryCode], sorted by population desc.
export type CityRow = [id: number, name: string, ascii: string, cc: string]

export type City = { id: number; name: string; cc: string; country: string }

type Entry = { city: City; keys: string[]; words: string[] }

export type CityIndex = { entries: Entry[]; byId: Map<number, City> }

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' })

export function cityLabel(c: City) {
  return `${c.name}, ${c.country}`
}

const countryNames = new Map<string, string>()

export function countryName(cc: string): string {
  let name = countryNames.get(cc)
  if (name === undefined) {
    try {
      name = regionNames.of(cc) ?? cc
    } catch {
      name = cc
    }
    countryNames.set(cc, name)
  }
  return name
}

/** Lowercase, strip accents and punctuation, collapse whitespace: "São Paulo" → "sao paulo". */
export function fold(s: string): string {
  return s
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
}

export function buildIndex(rows: CityRow[]): CityIndex {
  const entries: Entry[] = []
  const byId = new Map<number, City>()
  for (const [id, name, ascii, cc] of rows) {
    const city: City = { id, name, cc, country: countryName(cc) }
    const keys = [...new Set([fold(name), ascii ? fold(ascii) : ''].filter(Boolean))]
    entries.push({ city, keys, words: keys.flatMap((k) => k.split(' ').slice(1)) })
    byId.set(id, city)
  }
  return { entries, byId }
}

/**
 * Prefix search over the whole name or any later word, biggest place first: "york" lists
 * New York City above the many small Yorks.
 */
export function searchCities(index: CityIndex, query: string, limit = 8): City[] {
  const q = fold(query)
  if (!q) return []
  const out: City[] = []
  for (const e of index.entries) {
    if (e.keys.some((k) => k.startsWith(q)) || e.words.some((w) => w.startsWith(q))) {
      out.push(e.city)
      if (out.length >= limit) break
    }
  }
  return out
}

let loading: Promise<CityIndex> | undefined

/** Fetches /cities.json once (on first focus of a city field) and memoizes the index. */
export function loadCities(): Promise<CityIndex> {
  loading ??= fetch('/cities.json')
    .then((res) => {
      if (!res.ok) throw new Error(`cities.json: ${res.status}`)
      return res.json() as Promise<CityRow[]>
    })
    .then(buildIndex)
    .catch((err: unknown) => {
      loading = undefined // let the next focus retry
      throw err
    })
  return loading
}
