/** Scroll / geometry tokens for the Projects blue-panel entrance + exit. */
export const PROJECTS_SCROLL = {
  /**
   * Longer scrub distance so the cover reads as a deliberate wipe
   * over Experience, not an instant page swap.
   */
  scrubViewportFactor: 1.75,
  minScrubPx: 1080,
  /** Softer scrub lag — connected to scroll, but not snappy. */
  scrub: 0.75,
  /**
   * Extra Experience dwell (timeline already complete) before the wipe starts.
   */
  triggerStart: 'top+=12vh top',
  /** Desktop-only pin/slide (matches the Skills handoff mobile cutoff). */
  mobileMaxWidthPx: 960,
  /** Deep navy scene backdrop behind the panel once it owns the frame. */
  sceneBackdrop: '#05070f',
  /** Timeline segment lengths (share of the scrubbed timeline = 1). */
  panelSlideDuration: 1,
  /**
   * Experience content fades (opacity only) while the panel covers it, so the
   * exit flight later uncovers a plain Experience surface + rising Contact,
   * never stale timeline cards.
   */
  experienceFadeAt: 0.42,
  experienceFadeDuration: 0.55,
  /** Navy pin backdrop once Experience is mostly covered — avoids late gutter flash. */
  pinBackdropAt: 0.56,
  pinBackdropDuration: 0.4,
  settleHoldDuration: 0.2,
  /**
   * After Projects settles, scrub the blue scene out left + up so Contact
   * can continue as a normal document-flow page.
   */
  exitViewportFactor: 0.95,
  minExitPx: 640,
  exitDuration: 1,
  exitXPercent: -72,
  exitYPercent: -118,
  /**
   * Reveal Contact immediately as the panel leaves — pin fades with the
   * flight so there is no empty gap before the next page.
   */
  exitFadeAt: 0,
  /** Slightly longer pin fade so Contact reads under the flight. */
  exitFadeDuration: 1,
} as const

export type ProjectsPresentationMode = 'scroll' | 'static'

export function selectProjectsPresentationMode(input: {
  isMobile: boolean
  prefersReducedMotion: boolean
}): ProjectsPresentationMode {
  if (input.isMobile || input.prefersReducedMotion) return 'static'
  return 'scroll'
}

/**
 * Whether Projects should render its book (or fallback).
 * - Scroll mode: only once the panel wipe hands nav ownership to Projects.
 * - Static mode: there is no wipe, so ownership is never established —
 *   reveal as soon as the section is near the viewport.
 */
export function isProjectsContentReady(input: {
  mode: ProjectsPresentationMode
  navOwned: boolean
  sectionNear: boolean
}): boolean {
  if (input.navOwned) return true
  return input.mode === 'static' && input.sectionNear
}

/** Entrance scrub only (Experience wipe → settled Projects). */
export function projectsScrubDistancePx(viewportHeight: number): number {
  return Math.max(
    PROJECTS_SCROLL.minScrubPx,
    viewportHeight * PROJECTS_SCROLL.scrubViewportFactor,
  )
}

/** Exit scrub (Projects leaves → Contact owns normal scroll). */
export function projectsExitDistancePx(viewportHeight: number): number {
  return Math.max(
    PROJECTS_SCROLL.minExitPx,
    viewportHeight * PROJECTS_SCROLL.exitViewportFactor,
  )
}

/** Full Projects pin distance: entrance + exit. */
export function projectsTotalPinDistancePx(viewportHeight: number): number {
  return projectsScrubDistancePx(viewportHeight) + projectsExitDistancePx(viewportHeight)
}

/** Timeline time where entrance settle ends and the exit flight begins. */
export function projectsExitStartsAt(): number {
  return (
    Math.max(
      PROJECTS_SCROLL.panelSlideDuration,
      PROJECTS_SCROLL.experienceFadeAt + PROJECTS_SCROLL.experienceFadeDuration,
      PROJECTS_SCROLL.pinBackdropAt + PROJECTS_SCROLL.pinBackdropDuration,
    ) + PROJECTS_SCROLL.settleHoldDuration
  )
}

/** Total scrubbed timeline length (entrance settle + exit flight). */
export function projectsTimelineDuration(): number {
  return projectsExitStartsAt() + PROJECTS_SCROLL.exitDuration
}

/**
 * ScrollTrigger progress (0–1) where chrome may switch to Projects.
 * Default: panel fully wiped in (xPercent ≈ 0), still before the exit flight.
 */
export function projectsNavReadyProgress(
  wipeCompleteRatio = 1,
): number {
  const ratio = Math.min(1, Math.max(0, wipeCompleteRatio))
  return (
    (PROJECTS_SCROLL.panelSlideDuration * ratio) / projectsTimelineDuration()
  )
}

/**
 * Safe programmatic landing inside Projects ownership.
 * Past the nav-ready threshold, before the exit flight — avoids chrome flicker
 * when rounding lands exactly on the ownership boundary.
 */
export function projectsNavLandingProgress(): number {
  const ready = projectsNavReadyProgress()
  const exitStart = projectsExitStartsAt() / projectsTimelineDuration()
  if (!(exitStart > ready)) return Math.min(0.99, ready + 0.02)
  const landing = ready + (exitStart - ready) * 0.2
  return Math.min(landing, exitStart - 0.01)
}
