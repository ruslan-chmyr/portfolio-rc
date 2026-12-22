import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DISABLED_ANALYTICS } from '../../shared/analytics/analyticsConfig'
import type { Timers } from '../../shared/analytics/engagement'
import { readyAnalytics, resetAnalyticsDom } from '../../shared/analytics/__fixtures__/analyticsTestUtils'
import { createAnalytics } from '../../shared/analytics/createAnalytics'
import { startPageAnalytics, type PageAnalyticsHandle } from './startPortfolioAnalytics'

const noSpeedInsights = { start: () => {}, started: false }

function setScroll(scrollY: number, scrollHeight = 6_000, innerHeight = 1_000) {
  Object.defineProperty(window, 'scrollY', { value: scrollY, configurable: true })
  Object.defineProperty(window, 'innerHeight', { value: innerHeight, configurable: true })
  Object.defineProperty(document.documentElement, 'scrollHeight', { value: scrollHeight, configurable: true })
  window.dispatchEvent(new Event('scroll'))
}

function setVisibility(state: 'visible' | 'hidden') {
  Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
  document.dispatchEvent(new Event('visibilitychange'))
}

const realTimers = (): Timers => ({
  setTimeout: (cb, ms) => setTimeout(cb, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
  now: () => Date.now(),
})

describe('startPageAnalytics', () => {
  let handle: PageAnalyticsHandle | null = null

  beforeEach(() => {
    vi.useFakeTimers()
    resetAnalyticsDom()
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((cb) => {
      cb(0)
      return 1
    })
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    document.documentElement.classList.add('portfolio-native-scroll')
  })

  afterEach(() => {
    handle?.stop()
    handle = null
    document.documentElement.classList.remove('portfolio-native-scroll')
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('does nothing when analytics is disabled', () => {
    const service = createAnalytics({ config: DISABLED_ANALYTICS, context: { profile: 'frontend', language: 'en' } })
    const add = vi.spyOn(window, 'addEventListener')
    handle = startPageAnalytics({ analytics: service, config: DISABLED_ANALYTICS, speedInsights: noSpeedInsights })
    expect(add.mock.calls.some(([type]) => type === 'scroll')).toBe(false)
  })

  it('reports scroll milestones once, and only after the intro hands over native scroll', () => {
    const { service, calls } = readyAnalytics()
    handle = startPageAnalytics({ analytics: service, config: DISABLED_ANALYTICS, speedInsights: noSpeedInsights, timers: realTimers() })
    document.documentElement.classList.remove('portfolio-native-scroll')
    setScroll(4_000)
    expect(calls).toEqual([])
    document.documentElement.classList.add('portfolio-native-scroll')
    setScroll(1_300)
    setScroll(1_400)
    setScroll(2_600)
    expect(calls).toEqual([
      ['scroll_depth', { percentage: 25 }],
      ['scroll_depth', { percentage: 50 }],
    ])
    setScroll(5_000)
    setScroll(100)
    setScroll(5_000)
    expect(calls.map(([, data]) => data?.percentage)).toEqual([25, 50, 75, 100])
  })

  it('reports an engaged visit after 30 s of visible time, ignoring hidden time', () => {
    const { service, calls } = readyAnalytics()
    handle = startPageAnalytics({ analytics: service, config: DISABLED_ANALYTICS, speedInsights: noSpeedInsights, timers: realTimers() })
    vi.advanceTimersByTime(25_000)
    setVisibility('hidden')
    vi.advanceTimersByTime(120_000)
    expect(calls).toEqual([])
    setVisibility('visible')
    vi.advanceTimersByTime(5_000)
    expect(calls).toEqual([['engaged_visit', { profile: 'frontend' }]])
    vi.advanceTimersByTime(60_000)
    expect(calls).toHaveLength(1)
  })

  it('starts Speed Insights, and again on consent changes', () => {
    const { service } = readyAnalytics()
    const start = vi.fn()
    handle = startPageAnalytics({ analytics: service, config: DISABLED_ANALYTICS, speedInsights: { start, started: false } })
    expect(start).toHaveBeenCalledTimes(1)
    service.setConsent('granted')
    expect(start).toHaveBeenCalledTimes(2)
  })
})
