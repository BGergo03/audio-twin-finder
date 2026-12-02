// Builds public/cities.json from GeoNames cities1000 (CC BY 4.0).
// Output: [id, name, asciiname, countryCode][], sorted by population desc (population itself is dropped).
// asciiname is "" when it equals name (most rows), to keep the file small.
// Run: npm run build:cities
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const SOURCE = 'https://download.geonames.org/export/dump/cities1000.zip'
const OUT = new URL('../public/cities.json', import.meta.url)

type City = [id: number, name: string, ascii: string, cc: string, pop: number]

const dir = mkdtempSync(join(tmpdir(), 'cities-'))
try {
  const zipPath = join(dir, 'cities1000.zip')
  const res = await fetch(SOURCE)
  if (!res.ok) throw new Error(`Download failed: ${res.status} ${res.statusText}`)
  writeFileSync(zipPath, Buffer.from(await res.arrayBuffer()))

  const tsv = execFileSync('unzip', ['-p', zipPath, 'cities1000.txt'], { maxBuffer: 256 * 1024 * 1024 }).toString(
    'utf8',
  )

  const cities: City[] = []
  for (const line of tsv.split('\n')) {
    if (!line) continue
    // geonameid, name, asciiname, alternatenames, lat, lon, fclass, fcode, cc, cc2, admin1-4, population, …
    const cols = line.split('\t')
    const id = Number(cols[0])
    const cc = cols[8]
    if (!Number.isInteger(id) || !cc) continue
    const ascii = cols[2] && cols[2] !== cols[1] ? cols[2] : ''
    cities.push([id, cols[1], ascii, cc, Number(cols[14]) || 0])
  }
  cities.sort((a, b) => b[4] - a[4])

  writeFileSync(OUT, JSON.stringify(cities.map(([id, name, ascii, cc]) => [id, name, ascii, cc])))
  console.log(`Wrote ${cities.length} cities, ${(statSync(OUT).size / 1024).toFixed(0)} KB → public/cities.json`)
} finally {
  rmSync(dir, { recursive: true, force: true })
}
