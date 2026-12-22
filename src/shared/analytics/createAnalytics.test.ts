import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DISABLED_ANALYTICS } from './analyticsConfig'
import { ANALYTICS_CONSENT_STORAGE_KEY } from './analyticsConsent'
import {
  createAnalytics,
  MAX_QUEUED_EVENTS,
  UMAMI_BEFORE_SEND_GLOBAL,
  UMAMI_SCRIPT_ID,
  type CreateAnalyticsOptions,
} from './createAnalytics'
import {
  enabledConfig,
  readyAnalytics,
  resetAnalyticsDom,
  TEST_SCRIPT_URL,
  TEST_WEBSITE_ID,
  type TrackCall,
} from './__fixtures__/analyticsTestUtils'

const CONTEXT = { profile: 'frontend', language: 'en' } as const

const make = (overrides: Partial<CreateAnalyticsOptions> = {}) =>
  createAnalytics({ config: enabledConfig(), context: CONTEXT, getWindow: () => window, ...overrides })

const scripts = () => document.querySelectorAll(`script#${UMAMI_SCRIPT_ID}`)
const script = () => document.getElementById(UMAMI_SCRIPT_ID) as HTMLScriptElement

/** Simulates the tracker finishing its download. */
function loadTracker(calls: TrackCall[] = []) {
  window.umami = { track: (name, data) => calls.push([name, data]) }
  script().dispatchEvent(new Event('load'))
  return calls
}

function setBrowserSignals(signals: { doNotTrack?: string | null; globalPrivacyControl?: boolean }) {
  Object.defineProperty(window.navigator, 'doNotTrack', { value: signals.doNotTrack ?? null, configurable: true })
  Object.defineProperty(window.navigator, 'globalPrivacyControl', {
    value: signals.globalPrivacyControl,
    configurable: true,
  })
}

describe('createAnalytics', () => {
  const fetchSpy = vi.fn()

  beforeEach(() => {
    resetAnalyticsDom()
    setBrowserSignals({})
    vi.stubGlobal('fetch', fetchSpy)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    // No test may ever reach the network.
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockReset()
  })

  describe('disabled mode', () => {
    it('injects nothing and accepts no events', () => {
      const service = make({ config: DISABLED_ANALYTICS })
      service.init()
      expect(scripts()).toHaveLength(0)
      expect(service.getStatus()).toBe('disabled')
      expect(service.isEnabled()).toBe(false)
      expect(service.isAvailable()).toBe(false)
      expect(service.track('scroll_depth', { percentage: 25 })).toBe(false)
    })

    it('is disabled outside a browser', () => {
      const service = make({ getWindow: () => undefined })
      service.init()
      expect(service.getStatus()).toBe('disabled')
      expect(service.track('engaged_visit', {})).toBe(false)
    })
  })

  describe('initialization', () => {
    it('injects one deferred tracker script with privacy attributes', () => {
      const service = make({
        config: enabledConfig({
          umami: { enabled: true, websiteId: TEST_WEBSITE_ID, scriptUrl: TEST_SCRIPT_URL, domains: ['site.test'] },
        }),
      })
      service.init()
      const el = script()
      expect(el.src).toBe(TEST_SCRIPT_URL)
      expect(el.async).toBe(true)
      expect(el.defer).toBe(true)
      expect(el.dataset).toMatchObject({
        websiteId: TEST_WEBSITE_ID,
        domains: 'site.test',
        doNotTrack: 'true',
        excludeHash: 'true',
        beforeSend: UMAMI_BEFORE_SEND_GLOBAL,
      })
      expect(typeof (window as unknown as Record<string, unknown>)[UMAMI_BEFORE_SEND_GLOBAL]).toBe('function')
      expect(service.getStatus()).toBe('loading')
    })

    it('never injects twice (repeated init, Strict Mode replays, a second instance)', () => {
      const service = make()
      service.init()
      service.init()
      make().init()
      expect(scripts()).toHaveLength(1)
    })

    it('buffers events while loading and flushes them once the tracker is ready', () => {
      const service = make()
      service.init()
      expect(service.track('scroll_depth', { percentage: 25 })).toBe(true)
      expect(service.track('github_click', { placement: 'contact_section' })).toBe(true)
      const calls = loadTracker()
      expect(service.getStatus()).toBe('ready')
      expect(service.isAvailable()).toBe(true)
      expect(calls).toEqual([
        ['scroll_depth', { percentage: 25 }],
        ['github_click', { placement: 'contact_section' }],
      ])
    })

    it('bounds the buffer', () => {
      const service = make()
      service.init()
      for (let i = 0; i < MAX_QUEUED_EVENTS + 5; i += 1) service.track('engaged_visit', {})
      expect(loadTracker()).toHaveLength(MAX_QUEUED_EVENTS)
    })
  })

  describe('missing or blocked tracker', () => {
    it('a script error (ad blocker, offline) disables tracking without throwing', () => {
      const service = make()
      service.init()
      service.track('engaged_visit', {})
      script().dispatchEvent(new Event('error'))
      expect(service.getStatus()).toBe('unavailable')
      expect(() => service.track('engaged_visit', {})).not.toThrow()
      expect(service.track('engaged_visit', {})).toBe(false)
    })

    it('a script that loads without exposing window.umami counts as unavailable', () => {
      const service = make()
      service.init()
      service.track('engaged_visit', {})
      script().dispatchEvent(new Event('load'))
      expect(service.getStatus()).toBe('unavailable')
    })

    it('a throwing tracker never breaks the caller', () => {
      const { service } = readyAnalytics()
      window.umami = {
        track: () => {
          throw new Error('tracker crashed')
        },
      }
      expect(() => service.track('github_click', { placement: 'nav' })).not.toThrow()
    })
  })

  describe('typed events', () => {
    it('adds the active profile and language where the event declares them', () => {
      const { service, calls } = readyAnalytics()
      service.track('section_view', { section: 'projects' })
      service.track('resume_download', {})
      service.track('skill_board_switch', { previous_board: 'fe', current_board: 'ai' })
      expect(calls).toEqual([
        ['section_view', { section: 'projects', profile: 'frontend' }],
        ['resume_download', { profile: 'frontend', language: 'en' }],
        ['skill_board_switch', { previous_board: 'fe', current_board: 'ai' }],
      ])
    })

    it('drops invalid payloads with a development warning', () => {
      const warn = vi.fn()
      window.umami = { track: vi.fn() }
      const el = document.createElement('script')
      el.id = UMAMI_SCRIPT_ID
      document.head.append(el)
      const service = make({ warn })
      service.init()
      expect(service.track('scroll_depth', { percentage: 33 as 25 })).toBe(false)
      expect(service.track('unknown_event' as 'engaged_visit', {})).toBe(false)
      expect(window.umami.track).not.toHaveBeenCalled()
      expect(warn).toHaveBeenCalledTimes(2)
    })

    it('trackOnce sends a key at most once per page visit', () => {
      const { service, calls } = readyAnalytics()
      expect(service.trackOnce('about', 'section_view', { section: 'about' })).toBe(true)
      expect(service.trackOnce('about', 'section_view', { section: 'about' })).toBe(false)
      expect(service.trackOnce('contact', 'section_view', { section: 'contact' })).toBe(true)
      expect(calls).toHaveLength(2)
    })
  })

  describe('consent and privacy', () => {
    it('opt-in mode loads nothing before consent, and loads once granted', () => {
      const service = make({ config: enabledConfig({ consentMode: 'opt-in' }) })
      service.init()
      expect(scripts()).toHaveLength(0)
      expect(service.getStatus()).toBe('no-consent')
      expect(service.track('engaged_visit', {})).toBe(false)
      service.setConsent('granted')
      expect(scripts()).toHaveLength(1)
      expect(window.localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY)).toBe('granted')
    })

    it('a stored refusal keeps the tracker from loading', () => {
      window.localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, 'denied')
      const service = make()
      service.init()
      expect(scripts()).toHaveLength(0)
      expect(service.isEnabled()).toBe(false)
    })

    it.each([
      ['Global Privacy Control', { globalPrivacyControl: true }],
      ['Do Not Track', { doNotTrack: '1' }],
    ])('%s disables tracking regardless of the stored choice', (_label, signals) => {
      setBrowserSignals(signals)
      window.localStorage.setItem(ANALYTICS_CONSENT_STORAGE_KEY, 'granted')
      const service = make()
      service.init()
      expect(scripts()).toHaveLength(0)
      expect(service.getConsent()).toMatchObject({ allowed: false, browserOptOut: true })
    })

    it('revoking consent stops events and cancels tracker sends; notifies subscribers', () => {
      const { service, calls } = readyAnalytics()
      const listener = vi.fn()
      service.subscribe(listener)
      service.setConsent('denied')
      expect(listener).toHaveBeenCalled()
      expect(service.track('engaged_visit', {})).toBe(false)
      expect(calls).toHaveLength(0)
    })

    it('the before-send hook strips non-UTM parameters and cancels without consent', () => {
      const service = make()
      service.init()
      const beforeSend = (window as unknown as Record<string, (t: string, p: unknown) => unknown>)[
        UMAMI_BEFORE_SEND_GLOBAL
      ]!
      expect(
        beforeSend('event', {
          url: '/?perf=1&utm_source=linkedin#contact',
          referrer: 'https://www.google.com/search?q=private+query',
          name: 'x',
        }),
      ).toEqual({ url: '/?utm_source=linkedin', referrer: 'https://www.google.com/search', name: 'x' })
      service.setConsent('denied')
      expect(beforeSend('event', { url: '/' })).toBe(false)
      expect(beforeSend('event', null)).toBe(false)
    })
  })
})
