import { useEffect, useRef } from 'react'
import { analytics as defaultAnalytics } from '../../../app/analytics/portfolioAnalytics'
import type { BookDirection } from '../../../shared/analytics/analyticsEvents'
import type { AnalyticsService } from '../../../shared/analytics/createAnalytics'
import type { ProjectBookEntry } from '../model/projectBookData'

export type BookNavigation = {
  direction: BookDirection
  /** Stable id of the project now shown, or `cover` / `back_cover`. */
  project_id: string
  /** The project now shown, when the destination is a project spread. */
  openedProject: string | null
}

/**
 * 3D book pages: 0 = closed on the cover, 1…n = project n-1's spread,
 * n+1 = closed on the back cover (`buildBookSheets`).
 */
export function describeBookPageChange(
  previous: number,
  next: number,
  entries: readonly ProjectBookEntry[],
): BookNavigation | null {
  if (previous === next) return null
  if (next <= 0) return { direction: 'close', project_id: 'cover', openedProject: null }
  const entry = entries[next - 1]
  const direction: BookDirection = next > previous ? 'next' : 'previous'
  if (!entry) return { direction, project_id: 'back_cover', openedProject: null }
  return { direction, project_id: entry.id, openedProject: entry.id }
}

/** 2D fallback: one spread per project, index 0…n-1. */
export function describeSpreadChange(
  previous: number,
  next: number,
  entries: readonly ProjectBookEntry[],
): BookNavigation | null {
  if (previous === next) return null
  const entry = entries[next]
  if (!entry) return null
  return { direction: next > previous ? 'next' : 'previous', project_id: entry.id, openedProject: entry.id }
}

export function reportBookNavigation(navigation: BookNavigation | null, service: AnalyticsService): void {
  if (!navigation) return
  service.track('projects_book_navigate', {
    direction: navigation.direction,
    project_id: navigation.project_id,
  })
  if (navigation.openedProject) {
    service.trackOnce(navigation.openedProject, 'project_open', { project_id: navigation.openedProject })
  }
}

/**
 * Reports page changes after they commit. The first render (and Strict
 * Mode's effect replay) only records the starting page, so mounting the book
 * never sends an event.
 */
export function useProjectBookAnalytics(
  position: number,
  entries: readonly ProjectBookEntry[],
  describe: typeof describeBookPageChange,
  service: AnalyticsService = defaultAnalytics,
): void {
  const previous = useRef<number | null>(null)
  useEffect(() => {
    const last = previous.current
    previous.current = position
    if (last === null) return
    reportBookNavigation(describe(last, position, entries), service)
  }, [describe, entries, position, service])
}
