import { activeProfile } from '../../content/profile/activeProfile'
import type { RuntimeAnalyticsConfig } from '../../shared/analytics/analyticsConfig'
import { createAnalytics } from '../../shared/analytics/createAnalytics'

/** Replaced at build time by `config/portfolioProfilePlugin.ts`. */
declare const __PORTFOLIO_ANALYTICS__: RuntimeAnalyticsConfig

/** Resolved once by the Vite plugin; tests and local builds receive a disabled config. */
export const analyticsConfig: RuntimeAnalyticsConfig = __PORTFOLIO_ANALYTICS__

/** Primary subtag of `<html lang>`, e.g. `en`. The site currently ships one language. */
export function documentLanguage(doc: Document | undefined = globalThis.document): string {
  const lang = doc?.documentElement.lang.trim().toLowerCase().split('-')[0] ?? ''
  return /^[a-z]{2,3}$/.test(lang) ? lang : 'en'
}

/**
 * The portfolio's analytics service. UI code calls `analytics.track()` /
 * `analytics.trackOnce()` with catalog events; nothing else talks to Umami.
 * The active profile and language are added to the events that declare them.
 */
export const analytics = createAnalytics({
  config: analyticsConfig,
  context: { profile: activeProfile.id, language: documentLanguage() },
  warn: import.meta.env.DEV ? (message) => console.warn(message) : undefined,
})
