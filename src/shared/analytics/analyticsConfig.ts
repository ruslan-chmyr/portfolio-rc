/**
 * Analytics configuration contract and its single resolver.
 *
 * Self-contained on purpose (no app or Node imports): like
 * `src/content/profile/profileConfig.ts`, it is executed by the Vite plugin
 * (`config/portfolioProfilePlugin.ts`) at build time. The app never reads
 * `import.meta.env` for analytics; it receives the resolved result through the
 * `__PORTFOLIO_ANALYTICS__` constant (see `analyticsRuntime.ts`).
 *
 * See docs/analytics.md.
 */

export const ANALYTICS_ENABLED_ENV = 'VITE_ANALYTICS_ENABLED'
export const UMAMI_WEBSITE_ID_ENV = 'VITE_UMAMI_WEBSITE_ID'
export const UMAMI_SCRIPT_URL_ENV = 'VITE_UMAMI_SCRIPT_URL'
/** Opt-in for builds that are not production deployments (local, preview, dev server). */
export const ANALYTICS_NON_PRODUCTION_ENV = 'VITE_ANALYTICS_ALLOW_NON_PRODUCTION'
/** `opt-out` (default) or `opt-in`: whether analytics waits for the visitor's consent. */
export const ANALYTICS_CONSENT_MODE_ENV = 'VITE_ANALYTICS_CONSENT_MODE'
/** `false` turns Vercel Speed Insights off; it is on by default for Vercel production builds. */
export const SPEED_INSIGHTS_ENABLED_ENV = 'VITE_SPEED_INSIGHTS_ENABLED'

export const ANALYTICS_CONSENT_MODES = ['opt-out', 'opt-in'] as const
export type AnalyticsConsentMode = (typeof ANALYTICS_CONSENT_MODES)[number]

/** What the app receives at build time (`__PORTFOLIO_ANALYTICS__`). */
export type RuntimeAnalyticsConfig = {
  umami: {
    /** True only when configuration is complete and the build may be tracked. */
    enabled: boolean
    websiteId: string
    scriptUrl: string
    /**
     * Hostnames Umami may record (`data-domains`). The production host when
     * `PORTFOLIO_SITE_URL` is set, so stray copies of the bundle never report.
     */
    domains: readonly string[]
  }
  speedInsights: { enabled: boolean }
  consentMode: AnalyticsConsentMode
}

export type ResolvedAnalyticsConfig = RuntimeAnalyticsConfig & {
  /** Why Umami is off (empty when it is on). Logged by the build. */
  disabledReasons: readonly string[]
}

export const DISABLED_ANALYTICS: RuntimeAnalyticsConfig = {
  umami: { enabled: false, websiteId: '', scriptUrl: '', domains: [] },
  speedInsights: { enabled: false },
  consentMode: 'opt-out',
}

export class AnalyticsConfigError extends Error {
  constructor(message: string) {
    super(`[analytics] ${message}`)
    this.name = 'AnalyticsConfigError'
  }
}

type Env = Readonly<Record<string, string | undefined>>

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** `true` / `false`; empty or unset gives `fallback`. Anything else is a configuration error. */
export function parseBooleanFlag(env: Env, key: string, fallback: boolean): boolean {
  const raw = env[key]?.trim().toLowerCase() ?? ''
  if (raw === '') return fallback
  if (raw === 'true') return true
  if (raw === 'false') return false
  throw new AnalyticsConfigError(`${key}="${env[key]}" must be "true" or "false".`)
}

export function parseConsentMode(env: Env): AnalyticsConsentMode {
  const raw = env[ANALYTICS_CONSENT_MODE_ENV]?.trim().toLowerCase() ?? ''
  if (raw === '') return 'opt-out'
  if ((ANALYTICS_CONSENT_MODES as readonly string[]).includes(raw)) return raw as AnalyticsConsentMode
  throw new AnalyticsConfigError(
    `${ANALYTICS_CONSENT_MODE_ENV}="${env[ANALYTICS_CONSENT_MODE_ENV]}" must be one of: ${ANALYTICS_CONSENT_MODES.join(', ')}.`,
  )
}

export function parseWebsiteId(raw: string): string {
  if (!UUID.test(raw)) {
    throw new AnalyticsConfigError(`${UMAMI_WEBSITE_ID_ENV}="${raw}" is not a Umami website ID (a UUID).`)
  }
  return raw.toLowerCase()
}

/** Absolute https script URL without credentials, query or fragment. */
export function parseScriptUrl(raw: string): string {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new AnalyticsConfigError(`${UMAMI_SCRIPT_URL_ENV}="${raw}" is not a valid absolute URL.`)
  }
  if (url.protocol !== 'https:') throw new AnalyticsConfigError(`${UMAMI_SCRIPT_URL_ENV} must use https.`)
  if (url.username || url.password || url.search || url.hash) {
    throw new AnalyticsConfigError(`${UMAMI_SCRIPT_URL_ENV} must not contain credentials, a query or a fragment.`)
  }
  return url.href
}

export type ResolveAnalyticsInput = {
  env: Env
  /** From the profile resolver: `production`, `preview`, `development` or `unknown`. */
  deployment: string
  /** `PORTFOLIO_SITE_URL` as a bare origin, or `null`. */
  siteUrl: string | null
  /** Vite mode. `test` never enables analytics. */
  mode: string
}

/**
 * Umami is enabled only when every condition holds:
 * - not a test run (`mode === 'test'`);
 * - `VITE_ANALYTICS_ENABLED=true`;
 * - `VITE_UMAMI_WEBSITE_ID` and `VITE_UMAMI_SCRIPT_URL` are both set;
 * - the build is a production deployment, or
 *   `VITE_ANALYTICS_ALLOW_NON_PRODUCTION=true` explicitly allows local,
 *   preview and dev-server builds.
 *
 * Missing values disable analytics; malformed values stop the build (like
 * every other variable in this project). Speed Insights follows the same
 * deployment rule, needs a Vercel build (`VERCEL_ENV`) and is on unless
 * `VITE_SPEED_INSIGHTS_ENABLED=false`.
 */
export function resolveAnalyticsConfig(input: ResolveAnalyticsInput): ResolvedAnalyticsConfig {
  const { env, deployment, siteUrl, mode } = input
  const reasons: string[] = []

  const requested = parseBooleanFlag(env, ANALYTICS_ENABLED_ENV, false)
  const allowNonProduction = parseBooleanFlag(env, ANALYTICS_NON_PRODUCTION_ENV, false)
  const consentMode = parseConsentMode(env)
  const rawId = env[UMAMI_WEBSITE_ID_ENV]?.trim() ?? ''
  const rawScript = env[UMAMI_SCRIPT_URL_ENV]?.trim() ?? ''
  // Validate whatever is set, even when disabled, so mistakes surface early.
  const websiteId = rawId ? parseWebsiteId(rawId) : ''
  const scriptUrl = rawScript ? parseScriptUrl(rawScript) : ''

  const isTest = mode === 'test'
  const deploymentAllowed = deployment === 'production' || allowNonProduction

  if (isTest) reasons.push('test run')
  if (!requested) reasons.push(`${ANALYTICS_ENABLED_ENV} is not "true"`)
  if (!websiteId) reasons.push(`${UMAMI_WEBSITE_ID_ENV} is not set`)
  if (!scriptUrl) reasons.push(`${UMAMI_SCRIPT_URL_ENV} is not set`)
  if (!deploymentAllowed) {
    reasons.push(`${deployment} deployment (set ${ANALYTICS_NON_PRODUCTION_ENV}=true to allow)`)
  }

  const umamiEnabled = reasons.length === 0
  const domains =
    umamiEnabled && deployment === 'production' && siteUrl ? [new URL(siteUrl).hostname] : []

  const speedInsightsEnabled =
    !isTest &&
    deploymentAllowed &&
    Boolean(env.VERCEL_ENV?.trim()) &&
    parseBooleanFlag(env, SPEED_INSIGHTS_ENABLED_ENV, true)

  return {
    umami: umamiEnabled
      ? { enabled: true, websiteId, scriptUrl, domains }
      : { ...DISABLED_ANALYTICS.umami },
    speedInsights: { enabled: speedInsightsEnabled },
    consentMode,
    disabledReasons: reasons,
  }
}

export function toRuntimeAnalytics(config: ResolvedAnalyticsConfig): RuntimeAnalyticsConfig {
  return { umami: config.umami, speedInsights: config.speedInsights, consentMode: config.consentMode }
}
