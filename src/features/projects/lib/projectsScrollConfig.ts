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

/**
 * Scroll-assisted completion of the entrance / exit flights (desktop scroll
 * mode only). Past a small share of a flight in the direction of travel, the
 * page scroll is tweened to the next resting frame.
 */
export const PROJECTS_ASSIST = {
  /** Share of a flight's scroll span that counts as intentional. */
  thresholdShare: 0.06,
  /** Tween duration scales with distance, clamped (seconds). */
  minDuration: 0.66,
  maxDuration: 1.26,
  pxPerSecond: 1240,
  ease: 'power2.out',
  /**
   * Wheel events closer together than this belong to the same gesture
   * (trackpad momentum emits every ~16 ms). A longer gap starts a new one only
   * if the delta stops decaying — momentum always decays, and a long frame
   * (e.g. the book mounting on landing) can stretch the gap mid-tail.
   */
  gestureGapMs: 180,
  /** Hard cap on absorbing post-landing momentum (macOS tails run ~1.5 s). */
  momentumMaxMs: 2000,
  /** Rendered-progress tolerance for "panel at rest" (scrub settling). */
  settledEpsilon: 0.002,
} as const

export type ProjectsAssistTarget = 'experience' | 'settled' | 'contact'

export type ProjectsAssistAnchors = {
  /** Progress where every entrance tween has finished (panel + backdrop at rest). */
  ready: number
  /** Progress where the exit flight begins. */
  exitStart: number
}

export function projectsAssistAnchors(): ProjectsAssistAnchors {
  return {
    ready: projectsEntranceCompleteProgress(),
    exitStart: projectsExitStartsAt() / projectsTimelineDuration(),
  }
}

/**
 * Which resting frame an intentional scroll into a flight should complete to.
 * `direction` is the sign of the user's last scroll movement. Inside the
 * settled window (or outside the pin) nothing is assisted.
 */
export function resolveProjectsAssistTarget(input: {
  progress: number
  direction: number
  anchors?: ProjectsAssistAnchors
  thresholdShare?: number
}): ProjectsAssistTarget | null {
  const { progress, direction } = input
  const { ready, exitStart } = input.anchors ?? projectsAssistAnchors()
  const share = input.thresholdShare ?? PROJECTS_ASSIST.thresholdShare
  if (!(progress > 0 && progress < 1) || direction === 0) return null

  if (progress < ready) {
    const threshold = ready * share
    if (direction > 0 && progress >= threshold) return 'settled'
    if (direction < 0 && progress <= ready - threshold) return 'experience'
    return null
  }
  if (progress > exitStart) {
    const threshold = (1 - exitStart) * share
    if (direction > 0 && progress >= exitStart + threshold) return 'contact'
    if (direction < 0 && progress <= 1 - threshold) return 'settled'
  }
  return null
}

/** Settled = scroll inside the rest window and the scrubbed panel at rest. */
export function isProjectsSceneSettled(input: {
  progress: number
  rendered: number
  anchors?: ProjectsAssistAnchors
}): boolean {
  const { ready, exitStart } = input.anchors ?? projectsAssistAnchors()
  const eps = PROJECTS_ASSIST.settledEpsilon
  return (
    input.progress >= ready &&
    input.progress <= exitStart &&
    input.rendered >= ready - eps &&
    input.rendered <= exitStart + eps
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
  const complete = projectsEntranceCompleteProgress()
  const exitStart = projectsExitStartsAt() / projectsTimelineDuration()
  if (!(exitStart > complete)) return Math.min(0.99, complete + 0.02)
  // A little into the settle hold: every entrance tween (panel, backdrop,
  // Experience fade) has finished, even with scrub lag.
  const landing = complete + (exitStart - complete) * 0.3
  return Math.min(landing, exitStart - 0.01)
}

/**
 * ScrollTrigger progress where every entrance tween has finished — panel
 * landed, scene backdrop fully painted, Experience faded. The settled frame
 * (hint, book wheel) and the entrance assist both start here.
 */
export function projectsEntranceCompleteProgress(): number {
  return (
    (projectsExitStartsAt() - PROJECTS_SCROLL.settleHoldDuration) /
    projectsTimelineDuration()
  )
}
