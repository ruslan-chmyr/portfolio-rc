import { act, createElement, StrictMode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readyAnalytics, resetAnalyticsDom } from '../../../shared/analytics/__fixtures__/analyticsTestUtils'
import type { AnalyticsService } from '../../../shared/analytics/createAnalytics'
import type { ProjectBookEntry } from '../model/projectBookData'
import {
  describeBookPageChange,
  describeSpreadChange,
  useProjectBookAnalytics,
} from './projectBookAnalytics'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const entries = ['angelbe', 'revealio', 'alty'].map((id) => ({ id }) as ProjectBookEntry)

describe('book navigation mapping', () => {
  it('maps 3D book pages to direction and stable project ids', () => {
    expect(describeBookPageChange(0, 1, entries)).toEqual({
      direction: 'next',
      project_id: 'angelbe',
      openedProject: 'angelbe',
    })
    expect(describeBookPageChange(3, 2, entries)).toMatchObject({ direction: 'previous', project_id: 'revealio' })
    expect(describeBookPageChange(3, 4, entries)).toEqual({
      direction: 'next',
      project_id: 'back_cover',
      openedProject: null,
    })
    expect(describeBookPageChange(2, 0, entries)).toEqual({ direction: 'close', project_id: 'cover', openedProject: null })
    expect(describeBookPageChange(2, 2, entries)).toBeNull()
  })

  it('maps fallback spreads', () => {
    expect(describeSpreadChange(0, 2, entries)).toMatchObject({ direction: 'next', project_id: 'alty' })
    expect(describeSpreadChange(2, 1, entries)).toMatchObject({ direction: 'previous', project_id: 'revealio' })
    expect(describeSpreadChange(1, 9, entries)).toBeNull()
  })
})

describe('useProjectBookAnalytics', () => {
  let root: Root
  let service: AnalyticsService
  let calls: ReturnType<typeof readyAnalytics>['calls']

  function Probe({ page }: { page: number }) {
    useProjectBookAnalytics(page, entries, describeBookPageChange, service)
    return null
  }
  const render = (page: number) =>
    act(() => root.render(createElement(StrictMode, null, createElement(Probe, { page }))))

  beforeEach(() => {
    resetAnalyticsDom()
    ;({ service, calls } = readyAnalytics())
    root = createRoot(document.createElement('div'))
  })
  afterEach(() => act(() => root.unmount()))

  it('sends nothing on mount (Strict Mode replays included) and re-renders without page changes', () => {
    render(0)
    render(0)
    expect(calls).toEqual([])
  })

  it('reports navigation, and each project opened once per visit', () => {
    render(0)
    render(1)
    render(2)
    render(1)
    render(0)
    expect(calls).toEqual([
      ['projects_book_navigate', { direction: 'next', project_id: 'angelbe' }],
      ['project_open', { project_id: 'angelbe', profile: 'frontend' }],
      ['projects_book_navigate', { direction: 'next', project_id: 'revealio' }],
      ['project_open', { project_id: 'revealio', profile: 'frontend' }],
      ['projects_book_navigate', { direction: 'previous', project_id: 'angelbe' }],
      ['projects_book_navigate', { direction: 'close', project_id: 'cover' }],
    ])
  })
})
