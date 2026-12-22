import { useEffect } from 'react'
import { analytics as defaultAnalytics } from '../../../app/analytics/portfolioAnalytics'
import type { AnalyticsService } from '../../../shared/analytics/createAnalytics'

/**
 * Mouse inspection follows hover, so a sweep across the keyboard inspects
 * many keys in passing. A skill counts as an interaction only once it has
 * stayed inspected this long (taps and keyboard presses stay put).
 */
export const SKILL_INTERACTION_DWELL_MS = 800

/** `skill_interaction` once per skill and board per visit, after the dwell. */
export function useSkillInteractionAnalytics(
  skillId: string | null,
  board: string,
  service: AnalyticsService = defaultAnalytics,
  dwellMs: number = SKILL_INTERACTION_DWELL_MS,
): void {
  useEffect(() => {
    if (!skillId || !service.isConfigured()) return
    const handle = window.setTimeout(() => {
      service.trackOnce(`${board}:${skillId}`, 'skill_interaction', { skill_id: skillId, board })
    }, dwellMs)
    return () => window.clearTimeout(handle)
  }, [board, dwellMs, service, skillId])
}
