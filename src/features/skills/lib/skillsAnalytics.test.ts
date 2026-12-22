import { act, createElement, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readyAnalytics, resetAnalyticsDom } from '../../../shared/analytics/__fixtures__/analyticsTestUtils'
import type { AnalyticsService } from '../../../shared/analytics/createAnalytics'
import { SKILL_INTERACTION_DWELL_MS, useSkillInteractionAnalytics } from './skillsAnalytics'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

describe('useSkillInteractionAnalytics', () => {
  let root: Root
  let service: AnalyticsService
  let calls: ReturnType<typeof readyAnalytics>['calls']

  function Probe({ skill, board }: { skill: string | null; board: string }) {
    useSkillInteractionAnalytics(skill, board, service)
    return null
  }
  const render = (skill: string | null, board = 'fe') =>
    act(() => root.render(createElement(StrictMode, null, createElement(Probe, { skill, board }))))

  beforeEach(() => {
    vi.useFakeTimers()
    resetAnalyticsDom()
    ;({ service, calls } = readyAnalytics())
    root = createRoot(document.createElement('div'))
  })
  afterEach(() => {
    act(() => root.unmount())
    vi.useRealTimers()
  })

  it('ignores keys swept over in passing', () => {
    for (const skill of ['react', 'typescript', 'vite', 'gsap']) {
      render(skill)
      act(() => vi.advanceTimersByTime(120))
    }
    render(null)
    act(() => vi.advanceTimersByTime(SKILL_INTERACTION_DWELL_MS * 2))
    expect(calls).toEqual([])
  })

  it('reports an inspected skill once per skill and board', () => {
    render('typescript')
    act(() => vi.advanceTimersByTime(SKILL_INTERACTION_DWELL_MS))
    render(null)
    render('typescript')
    act(() => vi.advanceTimersByTime(SKILL_INTERACTION_DWELL_MS))
    render('typescript', 'be')
    act(() => vi.advanceTimersByTime(SKILL_INTERACTION_DWELL_MS))
    expect(calls).toEqual([
      ['skill_interaction', { skill_id: 'typescript', board: 'fe' }],
      ['skill_interaction', { skill_id: 'typescript', board: 'be' }],
    ])
  })
})
