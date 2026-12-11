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
   * Pin as Projects' section top reaches the viewport top — the same scroll
   * position at which Experience (overlapped by one viewport) pins under it.
   * Must stay flush: ScrollTrigger offsets take px/% only (a former
   * `top+=12vh` parsed as 12px and pinned the scene 12px high, leaving a
   * strip of Experience under the panel). The entrance flight itself is the
   * dwell — the panel starts fully off-screen bottom-right.
   */
  triggerStart: 'top top',
  /** Desktop-only pin/slide (matches the Skills handoff mobile cutoff). */
  mobileMaxWidthPx: 960,
  /** Deep navy scene backdrop behind the panel once it owns the frame. */
  sceneBackdrop: '#05070f',
  /** Timeline segment lengths (share of the scrubbed timeline = 1). */
  panelSlideDuration: 1,
  /**
   * Diagonal entrance: the panel starts off-screen bottom-right on the exit's
   * own vector reversed (exitXPercent / exitYPercent), so entrance and exit
   * read as one continuous bottom-right → top-left flight. X and Y move
   * together from the first frame.
   */
  entranceXPercent: 72,
  entranceYPercent: 118,
  /**
   * Experience content fades (opacity only) only once the panel has arrived
   * and fully covers it — never while any of it is still visible — so the exit
   * flight later uncovers a plain Experience surface + rising Contact.
   */
  experienceFadeAt: 1,
  experienceFadeDuration: 0.05,
  /**
   * Navy pin backdrop fills the panel's inset gutters as it lands (last few %
   * of the flight), not earlier — Experience stays untinted until covered.
   */
  pinBackdropAt: 0.9,
  pinBackdropDuration: 0.15,
  settleHoldDuration: 0.15,
  /**
   * Share of the entrance flight at which the book mounts and starts drawing,
   * so it travels in with the panel and is present on arrival. Nav ownership
   * (interaction, chrome) still waits for the full arrival.
   */
  bookStageRatio: 0.5,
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
 * - Scroll mode: once the entrance flight stages the book (mid-flight), so it
 *   arrives with the panel.
 * - Static mode: there is no flight, so staging is never established —
 *   reveal as soon as the section is near the viewport.
 */
export function isProjectsContentReady(input: {
  mode: ProjectsPresentationMode
  staged: boolean
  sectionNear: boolean
}): boolean {
  if (input.staged) return true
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

/** ScrollTrigger progress (0–1) where the book mounts during the entrance flight. */
export function projectsBookStageProgress(): number {
  return projectsNavReadyProgress(PROJECTS_SCROLL.bookStageRatio)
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
