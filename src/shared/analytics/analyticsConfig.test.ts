import { describe, expect, it } from 'vitest'
import {
  AnalyticsConfigError,
  DISABLED_ANALYTICS,
  resolveAnalyticsConfig,
  toRuntimeAnalytics,
  type ResolveAnalyticsInput,
} from './analyticsConfig'
import { TEST_SCRIPT_URL, TEST_WEBSITE_ID } from './__fixtures__/analyticsTestUtils'

const COMPLETE = {
  VITE_ANALYTICS_ENABLED: 'true',
  VITE_UMAMI_WEBSITE_ID: TEST_WEBSITE_ID,
  VITE_UMAMI_SCRIPT_URL: TEST_SCRIPT_URL,
}

const resolve = (env: Record<string, string>, overrides: Partial<ResolveAnalyticsInput> = {}) =>
  resolveAnalyticsConfig({
    env,
    deployment: 'production',
    siteUrl: 'https://portfolio.example.com',
    mode: 'production',
    ...overrides,
  })

describe('resolveAnalyticsConfig', () => {
  it('is disabled by default (no configuration)', () => {
    const config = resolve({})
    expect(config.umami).toEqual(DISABLED_ANALYTICS.umami)
    expect(config.consentMode).toBe('opt-out')
    expect(config.disabledReasons.join(' ')).toMatch(/VITE_ANALYTICS_ENABLED/)
  })

  it('enables Umami for a complete production configuration, restricted to the site host', () => {
    const config = resolve(COMPLETE)
    expect(config.umami).toEqual({
      enabled: true,
      websiteId: TEST_WEBSITE_ID,
      scriptUrl: TEST_SCRIPT_URL,
      domains: ['portfolio.example.com'],
    })
    expect(config.disabledReasons).toEqual([])
  })

  it('has no domain restriction when PORTFOLIO_SITE_URL is unset', () => {
    expect(resolve(COMPLETE, { siteUrl: null }).umami.domains).toEqual([])
  })

  it.each([
    ['flag missing', { ...COMPLETE, VITE_ANALYTICS_ENABLED: '' }],
    ['flag false', { ...COMPLETE, VITE_ANALYTICS_ENABLED: 'false' }],
    ['website id missing', { ...COMPLETE, VITE_UMAMI_WEBSITE_ID: '' }],
    ['script url missing', { ...COMPLETE, VITE_UMAMI_SCRIPT_URL: '  ' }],
  ])('stays disabled when %s', (_label, env) => {
    expect(resolve(env).umami.enabled).toBe(false)
  })

  it.each(['preview', 'development', 'unknown'])('does not track %s deployments by default', (deployment) => {
    const config = resolve(COMPLETE, { deployment })
    expect(config.umami.enabled).toBe(false)
    expect(config.disabledReasons.join(' ')).toMatch(/VITE_ANALYTICS_ALLOW_NON_PRODUCTION/)
  })

  it('tracks a non-production build only with the explicit opt-in, without a domain restriction', () => {
    const config = resolve(
      { ...COMPLETE, VITE_ANALYTICS_ALLOW_NON_PRODUCTION: 'true' },
      { deployment: 'preview' },
    )
    expect(config.umami.enabled).toBe(true)
    expect(config.umami.domains).toEqual([])
  })

  it('never enables anything in test mode, even fully configured', () => {
    const config = resolve(
      { ...COMPLETE, VITE_ANALYTICS_ALLOW_NON_PRODUCTION: 'true', VERCEL_ENV: 'production' },
      { mode: 'test' },
    )
    expect(config.umami.enabled).toBe(false)
    expect(config.speedInsights.enabled).toBe(false)
  })

  it.each([
    [{ ...COMPLETE, VITE_ANALYTICS_ENABLED: 'yes' }, /must be "true" or "false"/],
    [{ ...COMPLETE, VITE_UMAMI_WEBSITE_ID: 'not-a-uuid' }, /not a Umami website ID/],
    [{ ...COMPLETE, VITE_UMAMI_SCRIPT_URL: 'http://cloud.umami.is/script.js' }, /must use https/],
    [{ ...COMPLETE, VITE_UMAMI_SCRIPT_URL: 'script.js' }, /not a valid absolute URL/],
    [{ ...COMPLETE, VITE_UMAMI_SCRIPT_URL: 'https://x.test/s.js?id=1' }, /query or a fragment/],
    [{ ...COMPLETE, VITE_ANALYTICS_CONSENT_MODE: 'always' }, /must be one of/],
  ])('rejects malformed values (%#)', (env, message) => {
    expect(() => resolve(env)).toThrow(AnalyticsConfigError)
    expect(() => resolve(env)).toThrow(message)
  })

  it('reads the consent mode', () => {
    expect(resolve({ ...COMPLETE, VITE_ANALYTICS_CONSENT_MODE: 'opt-in' }).consentMode).toBe('opt-in')
  })

  describe('Speed Insights', () => {
    it('is on for Vercel production builds', () => {
      expect(resolve({ VERCEL_ENV: 'production' }).speedInsights.enabled).toBe(true)
    })

    it('is off outside Vercel, for previews, and when switched off', () => {
      expect(resolve({}).speedInsights.enabled).toBe(false)
      expect(resolve({ VERCEL_ENV: 'preview' }, { deployment: 'preview' }).speedInsights.enabled).toBe(false)
      expect(
        resolve({ VERCEL_ENV: 'production', VITE_SPEED_INSIGHTS_ENABLED: 'false' }).speedInsights.enabled,
      ).toBe(false)
    })
  })

  it('exposes only the runtime fields to the bundle', () => {
    const runtime = toRuntimeAnalytics(resolve(COMPLETE))
    expect(Object.keys(runtime).sort()).toEqual(['consentMode', 'speedInsights', 'umami'])
  })
})
