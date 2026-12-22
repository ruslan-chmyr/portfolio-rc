import { act, createElement, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Timers } from '../../shared/analytics/engagement'
import { readyAnalytics, resetAnalyticsDom } from '../../shared/analytics/__fixtures__/analyticsTestUtils'
import type { AnalyticsService } from '../../shared/analytics/createAnalytics'
import type { PortfolioSectionId } from '../portfolio/lib/portfolioSections'
import { toAnalyticsSection, useSectionViewAnalytics } from './useSectionViewAnalytics'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const timers: Timers = {
  setTimeout: (cb, ms) => setTimeout(cb, ms),
  clearTimeout: (h) => clearTimeout(h as ReturnType<typeof setTimeout>),
  now: () => Date.now(),
}

function Probe({ section, analytics }: { section: PortfolioSectionId; analytics: AnalyticsService }) {
  useSectionViewAnalytics(section, { analytics, timers })
  return null
}

describe('useSectionViewAnalytics', () => {
  let root: Root
  let service: AnalyticsService
  let calls: ReturnType<typeof readyAnalytics>['calls']

  const render = (section: PortfolioSectionId) =>
    act(() => {
      root.render(createElement(StrictMode, null, createElement(Probe, { section, analytics: service })))
    })

  beforeEach(() => {
    vi.useFakeTimers()
    resetAnalyticsDom()
    ;({ service, calls } = readyAnalytics())
    Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
    root = createRoot(document.createElement('div'))
  })

  afterEach(() => {
    act(() => root.unmount())
    vi.useRealTimers()
  })

  it('maps navigation ids to stable analytics names', () => {
    expect(toAnalyticsSection('expertise')).toBe('skills')
    expect(toAnalyticsSection('intro')).toBeNull()
  })

  it('reports each meaningfully reached section once, under Strict Mode', () => {
    render('intro')
    act(() => vi.advanceTimersByTime(5_000))
    render('about')
    act(() => vi.advanceTimersByTime(1_000))
    render('expertise')
    act(() => vi.advanceTimersByTime(300)) // passed through
    render('experience')
    act(() => vi.advanceTimersByTime(1_000))
    render('about')
    act(() => vi.advanceTimersByTime(1_000))
    expect(calls).toEqual([
      ['section_view', { section: 'about', profile: 'frontend' }],
      ['section_view', { section: 'experience', profile: 'frontend' }],
    ])
  })

  it('does not count a section while the tab is hidden', () => {
    render('projects')
    act(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
      vi.advanceTimersByTime(10_000)
    })
    expect(calls).toEqual([])
    act(() => {
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
      vi.advanceTimersByTime(1_000)
    })
    expect(calls).toEqual([['section_view', { section: 'projects', profile: 'frontend' }]])
  })
})
