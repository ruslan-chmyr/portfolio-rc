import type { RuntimeAnalyticsConfig } from '../../shared/analytics/analyticsConfig'
import type { AnalyticsService } from '../../shared/analytics/createAnalytics'
import {
  browserTimers,
  createEngagementTimer,
  createScrollDepthTracker,
  type Timers,
} from '../../shared/analytics/engagement'
import { createSpeedInsights, type SpeedInsightsController } from '../../shared/analytics/speedInsights'

/** Set on <html> once the intro hands scrolling to the page (see `createIntroScrollHandoff`). */
const NATIVE_SCROLL_CLASS = 'portfolio-native-scroll'

export type PageAnalyticsHandle = { stop(): void }

export type StartPageAnalyticsOptions = {
  analytics: AnalyticsService
  config: RuntimeAnalyticsConfig
  win?: Window
  timers?: Timers
  speedInsights?: SpeedInsightsController
}

/**
 * Page-level analytics, started once from `main.tsx` (outside React, so Strict
 * Mode and re-renders cannot duplicate it):
 * - loads Umami (if configured and allowed);
 * - scroll depth milestones, measured on passive, frame-throttled scroll
 *   events only after the intro hands over native scroll;
 * - `engaged_visit` after 30 s of visible time;
 * - Vercel Speed Insights, deferred until the page is idle.
 * Every listener is passive and does no work when analytics is off.
 */
export function startPageAnalytics(options: StartPageAnalyticsOptions): PageAnalyticsHandle {
  const { analytics, config } = options
  const win = options.win ?? window
  const cleanups: (() => void)[] = []
  const stop = () => {
    for (const cleanup of cleanups.splice(0)) {
      try {
        cleanup()
      } catch {
        // ignore
      }
    }
  }

  try {
    const speedInsights =
      options.speedInsights ??
      createSpeedInsights({
        enabled: config.speedInsights.enabled,
        isAllowed: () => analytics.getConsent().allowed,
      })
    speedInsights.start()
    // Consent granted later (opt-in mode, or after revoking) starts it then.
    cleanups.push(analytics.subscribe(() => speedInsights.start()))

    if (!analytics.isConfigured()) return { stop }
    analytics.init()

    const doc = win.document
    const root = doc.documentElement

    const scroll = createScrollDepthTracker((percentage) => {
      analytics.trackOnce(String(percentage), 'scroll_depth', { percentage })
    })
    let frame = 0
    let scheduled = false
    const measure = () => {
      scheduled = false
      frame = 0
      if (!root.classList.contains(NATIVE_SCROLL_CLASS)) return
      scroll.check({
        scrollTop: win.scrollY,
        scrollHeight: root.scrollHeight,
        viewportHeight: win.innerHeight,
      })
      if (scroll.done) removeScroll()
    }
    const onScroll = () => {
      if (scheduled) return
      scheduled = true
      frame = win.requestAnimationFrame(measure)
    }
    const removeScroll = () => {
      win.removeEventListener('scroll', onScroll)
      if (scheduled) win.cancelAnimationFrame(frame)
      scheduled = false
    }
    win.addEventListener('scroll', onScroll, { passive: true })
    cleanups.push(removeScroll)

    const engagement = createEngagementTimer(() => {
      analytics.trackOnce('visit', 'engaged_visit', {})
    }, options.timers ?? browserTimers())
    const onVisibility = () => engagement.setVisible(doc.visibilityState === 'visible')
    onVisibility()
    doc.addEventListener('visibilitychange', onVisibility)
    cleanups.push(() => {
      doc.removeEventListener('visibilitychange', onVisibility)
      engagement.dispose()
    })
  } catch {
    // Analytics must never prevent the app from starting.
  }

  return { stop }
}
