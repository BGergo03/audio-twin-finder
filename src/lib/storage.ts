const KEY = 'audiotwin.tokens'

export function getTokens(): string[] {
  try {
    const raw = localStorage.getItem(KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === 'string') : []
  } catch {
    return []
  }
}

function setTokens(tokens: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(tokens))
  } catch {
    // Private mode or storage full: the link itself is still the way back.
  }
}

export function addToken(token: string) {
  setTokens([token, ...getTokens().filter((t) => t !== token)])
}

export function removeToken(token: string) {
  setTokens(getTokens().filter((t) => t !== token))
}
