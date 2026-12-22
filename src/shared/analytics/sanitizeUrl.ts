/**
 * URL hygiene for everything analytics sends (Umami pageviews and events,
 * Speed Insights vitals). Only the five standard UTM parameters survive, and
 * only with short, plain values; every other query parameter (debug flags,
 * tokens, anything a link might carry) and the fragment are removed.
 */

export const UTM_PARAMETERS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
] as const

export type UtmParameter = (typeof UTM_PARAMETERS)[number]

/** Letters, digits and `-`, `_`, `.`, `+`, space; at most 100 characters. No `@` (emails) or `/`. */
const SAFE_UTM_VALUE = /^[\p{L}\p{N} ._+-]{1,100}$/u

export function isSafeUtmValue(value: string): boolean {
  return SAFE_UTM_VALUE.test(value)
}

/** The visit's safe UTM parameters, in canonical order. */
export function readUtmParameters(search: string): Partial<Record<UtmParameter, string>> {
  const params = new URLSearchParams(search)
  const result: Partial<Record<UtmParameter, string>> = {}
  for (const key of UTM_PARAMETERS) {
    const value = params.get(key)?.trim()
    if (value && isSafeUtmValue(value)) result[key] = value
  }
  return result
}

const BASE = 'https://placeholder.invalid'

/**
 * Keeps path and safe UTM parameters; drops other parameters and the hash.
 * Accepts absolute URLs (returned absolute) and paths (returned as paths).
 * Unparseable input becomes `/`.
 */
export function sanitizeTrackedUrl(raw: string): string {
  const absolute = /^[a-z][a-z\d+.-]*:/i.test(raw)
  let url: URL
  try {
    url = new URL(raw, BASE)
  } catch {
    return '/'
  }
  const utm = readUtmParameters(url.search)
  const search = new URLSearchParams(utm as Record<string, string>).toString()
  const path = `${url.pathname}${search ? `?${search}` : ''}`
  return absolute ? `${url.origin}${path}` : path
}

/** Referrer reduced to origin and path: no query, no fragment. Empty stays empty. */
export function sanitizeReferrer(raw: string): string {
  if (!raw) return ''
  try {
    const url = new URL(raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return ''
    return `${url.origin}${url.pathname}`
  } catch {
    return ''
  }
}
