/**
 * Page-level engagement controllers. Pure state machines with injected time
 * and timers, so tests drive them deterministically; the DOM bindings live in
 * `src/app/analytics/`.
 */
import { SCROLL_DEPTH_MILESTONES, type ScrollDepthMilestone } from './analyticsEvents'

export type Timers = {
  setTimeout: (callback: () => void, ms: number) => unknown
  clearTimeout: (handle: unknown) => void
  now: () => number
}

export const browserTimers = (): Timers => ({
  setTimeout: (callback, ms) => window.setTimeout(callback, ms),
  clearTimeout: (handle) => window.clearTimeout(handle as number),
  now: () => performance.now(),
})

// --- Scroll depth -------------------------------------------------------------

export type ScrollMetrics = {
  scrollTop: number
  scrollHeight: number
  viewportHeight: number
}

/** Within this many px of the end counts as 100% (sub-pixel rounding, mobile toolbars). */
export const SCROLL_END_TOLERANCE_PX = 4

/**
 * Progress through the whole document, 0–100. GSAP ScrollTrigger pins add
 * their scroll distance to the document as pin spacing, so pinned scenes
 * (Skills hold, Projects wipe) count toward depth like ordinary scrolling.
 * `null` when the page cannot scroll.
 */
export function scrollPercentage({ scrollTop, scrollHeight, viewportHeight }: ScrollMetrics): number | null {
  const scrollable = scrollHeight - viewportHeight
  if (!(scrollable > 0)) return null
  if (scrollTop >= scrollable - SCROLL_END_TOLERANCE_PX) return 100
  return Math.max(0, Math.min(100, (scrollTop / scrollable) * 100))
}

export type ScrollDepthTracker = {
  /** Evaluates the current position; reports every newly passed milestone once. */
  check(metrics: ScrollMetrics): void
  /** True once every milestone has been reported. */
  readonly done: boolean
}

export function createScrollDepthTracker(
  onMilestone: (milestone: ScrollDepthMilestone) => void,
  milestones: readonly ScrollDepthMilestone[] = SCROLL_DEPTH_MILESTONES,
): ScrollDepthTracker {
  const reached = new Set<ScrollDepthMilestone>()
  return {
    check(metrics) {
      const percentage = scrollPercentage(metrics)
      if (percentage === null || metrics.scrollTop <= 0) return
      for (const milestone of milestones) {
        if (percentage >= milestone && !reached.has(milestone)) {
          reached.add(milestone)
          onMilestone(milestone)
        }
      }
    },
    get done() {
      return reached.size === milestones.length
    },
  }
}

// --- Engaged visit ------------------------------------------------------------

export const ENGAGED_VISIT_MS = 30_000

export type EngagementTimer = {
  /** Call on `visibilitychange` (and once at start) with the current visibility. */
  setVisible(visible: boolean): void
  /** Visible time accumulated so far, ms. */
  visibleMs(): number
  dispose(): void
  readonly engaged: boolean
}

/**
 * Fires `onEngaged` once, after `thresholdMs` of accumulated visible time.
 * Time while the tab is hidden is not counted.
 */
export function createEngagementTimer(
  onEngaged: () => void,
  timers: Timers,
  thresholdMs: number = ENGAGED_VISIT_MS,
): EngagementTimer {
  let accumulated = 0
  let visibleSince: number | null = null
  let handle: unknown = null
  let engaged = false
  let disposed = false

  const clear = () => {
    if (handle !== null) timers.clearTimeout(handle)
    handle = null
  }

  const fire = () => {
    handle = null
    if (engaged || disposed) return
    if (visibleSince !== null) {
      accumulated += timers.now() - visibleSince
      visibleSince = timers.now()
    }
    if (accumulated + 1 < thresholdMs) {
      // Timer fired early (throttled clocks); wait for the remainder.
      handle = timers.setTimeout(fire, thresholdMs - accumulated)
      return
    }
    engaged = true
    onEngaged()
  }

  return {
    setVisible(visible) {
      if (engaged || disposed) return
      if (visible) {
        if (visibleSince !== null) return
        visibleSince = timers.now()
        clear()
        handle = timers.setTimeout(fire, Math.max(0, thresholdMs - accumulated))
      } else {
        if (visibleSince === null) return
        accumulated += timers.now() - visibleSince
        visibleSince = null
        clear()
      }
    },
    visibleMs() {
      return accumulated + (visibleSince === null ? 0 : timers.now() - visibleSince)
    },
    dispose() {
      disposed = true
      clear()
    },
    get engaged() {
      return engaged
    },
  }
}

// --- Section views ------------------------------------------------------------

/**
 * A section counts as viewed once it has stayed the active section for this
 * long while the page is visible. Filters fly-through during navigation jumps
 * and flicker near section boundaries.
 */
export const SECTION_VIEW_DWELL_MS = 1_000

export type SectionViewTracker<S extends string> = {
  /** The currently active section, or `null` for none (intro, hidden tab). */
  setActive(section: S | null): void
  setVisible(visible: boolean): void
  dispose(): void
}

export function createSectionViewTracker<S extends string>(
  onView: (section: S) => boolean | void,
  timers: Timers,
  dwellMs: number = SECTION_VIEW_DWELL_MS,
): SectionViewTracker<S> {
  const viewed = new Set<S>()
  let active: S | null = null
  let visible = true
  let handle: unknown = null
  let disposed = false

  const clear = () => {
    if (handle !== null) timers.clearTimeout(handle)
    handle = null
  }

  const arm = () => {
    clear()
    if (disposed || !visible || active === null || viewed.has(active)) return
    const target = active
    handle = timers.setTimeout(() => {
      handle = null
      if (disposed || active !== target || !visible || viewed.has(target)) return
      // `false` = not recorded (e.g. no consent yet): the section may count later.
      if (onView(target) !== false) viewed.add(target)
    }, dwellMs)
  }

  return {
    setActive(section) {
      if (section === active) return
      active = section
      arm()
    },
    setVisible(next) {
      if (next === visible) return
      visible = next
      arm()
    },
    dispose() {
      disposed = true
      clear()
    },
  }
}
