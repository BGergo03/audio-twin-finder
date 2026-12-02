// Pure TS, no imports: runs in both the browser (Vite) and the edge function (Deno).

// Trailing " - Remastered 2011", " - Live", " - Radio Edit", ...
const VERSION_SUFFIX =
  /\s+-\s+.*\b(remaster(ed)?|live|version|edit|mix|remix|mono|stereo|demo|acoustic|bonus|single|deluxe)\b.*$/u
// "(feat. X)", "(ft X)", "(featuring X)", "(with X)"
const FEAT_PAREN = /[([]\s*(feat\.?|ft\.?|featuring|with)\s[^)\]]*[)\]]/gu
// Bare "feat. X" / "ft. X" suffix. "with" is NOT stripped here: "Dancing with Myself" must survive.
const FEAT_SUFFIX = /\s(feat\.?|ft\.?|featuring)\s.*$/u
// Anything in square brackets: "[Live]", "[Remastered]".
const BRACKETS = /\[[^\]]*\]/gu

function basic(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}+/gu, '') // strip diacritics
}

function cleanup(s: string): string {
  return s
    .replace(/&/g, ' and ')
    .replace(/['’`´]/gu, '') // "don't" -> "dont"
    .replace(/[^\p{L}\p{N}]+/gu, ' ') // other punctuation -> space
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Normalize an artist / song / genre name for fuzzy matching.
 * "Danza Kuduro (feat. Lucenzo)" -> "danza kuduro", "Beyoncé" -> "beyonce".
 */
export function normalizeText(input: string): string {
  const base = basic(input)
  const stripped = cleanup(
    base.replace(FEAT_PAREN, ' ').replace(BRACKETS, ' ').replace(VERSION_SUFFIX, '').replace(FEAT_SUFFIX, ''),
  )
  // If stripping ate everything (e.g. a title that is literally "[Untitled]"), keep the plain version.
  return stripped || cleanup(base)
}
