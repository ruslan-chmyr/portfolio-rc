import { useEffect, useRef } from 'react'
import type { AnalyticsSection } from '../../shared/analytics/analyticsEvents'
import type { AnalyticsService } from '../../shared/analytics/createAnalytics'
import {
  browserTimers,
  createSectionViewTracker,
  type SectionViewTracker,
  type Timers,
} from '../../shared/analytics/engagement'
import type { PortfolioSectionId } from '../portfolio/lib/portfolioSections'
import { analytics as defaultAnalytics } from './portfolioAnalytics'

/** Navigation section ids → stable analytics names (`expertise` is the Skills section). */
const SECTION_NAMES: Record<PortfolioSectionId, AnalyticsSection | null> = {
  intro: null,
  about: 'about',
  expertise: 'skills',
  experience: 'experience',
  projects: 'projects',
  contact: 'contact',
}

export function toAnalyticsSection(id: PortfolioSectionId): AnalyticsSection | null {
  return SECTION_NAMES[id] ?? null
}

/**
 * `section_view` from the navigation's active section: the same priority
 * rules the chrome uses (scene ownership for the pinned Skills / Projects
 * scenes, a 35% viewport probe otherwise), plus a dwell time while the tab is
 * visible. Each section is reported once per page visit.
 */
export function useSectionViewAnalytics(
  activeSection: PortfolioSectionId,
  options: { analytics?: AnalyticsService; timers?: Timers } = {},
): void {
  const service = options.analytics ?? defaultAnalytics
  const timers = options.timers
  const trackerRef = useRef<SectionViewTracker<AnalyticsSection> | null>(null)

  useEffect(() => {
    if (!service.isConfigured()) return
    const tracker = createSectionViewTracker<AnalyticsSection>(
      (section) => service.trackOnce(section, 'section_view', { section }),
      timers ?? browserTimers(),
    )
    const onVisibility = () => tracker.setVisible(document.visibilityState === 'visible')
    onVisibility()
    document.addEventListener('visibilitychange', onVisibility)
    trackerRef.current = tracker
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      tracker.dispose()
      trackerRef.current = null
    }
  }, [service, timers])

  // Declared after the tracker effect, so on mount (and Strict Mode's replay)
  // it runs against the freshly created tracker.
  useEffect(() => {
    trackerRef.current?.setActive(toAnalyticsSection(activeSection))
  }, [activeSection, service, timers])
}
