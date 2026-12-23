export const ABOUT_SCROLL = {
  /** Storytelling scrub travel (viewport heights) before Skills starts to rise. */
  pinViewportFactor: 3.35,
  minPinPx: 1760,
  /**
   * Extra pinned travel (same scale as pinViewportFactor) while Skills rises
   * over the settled About frame. Skills overlaps About by one full viewport
   * in CSS and is scrub-translated so it still travels bottom → top within
   * this shorter distance (see createAboutScrollController).
   */
  revealViewportFactor: 0.6,
  /**
   * Visual-only glide (s) of the Skills rise toward the scroll-locked reveal
   * position, so discrete wheel notches don't step the stack 1.67× per frame.
   * Trigger positions, pin distances and the transform-free state past the
   * reveal are untouched (see shouldSnapReveal).
   */
  revealSmoothing: 0.18,
  /** Reveal progress jumps larger than this (flings, navigation) apply at once. */
  revealSnapDelta: 0.5,
  /**
   * A glide that is still running once scroll is this far (viewport heights)
   * outside the reveal lands at once — long before any later pin (Experience,
   * ≥ 1 viewport on) can engage under a transformed stack.
   */
  revealGlideOvershootViewport: 0.25,
  scrub: 0.9,
  triggerStart: 'top top',
} as const

export const ABOUT_TYPE_ENTRANCE = {
  fromScale: 0.36,
  fromY: 32,
  fromOpacity: 0.25,
} as const

/** Final scale for headline words — large but clear of the content band. */
export const ABOUT_FINAL_WORD_SCALE = 0.6

/** Slightly smaller settle scale on short laptop viewports (e.g. 13" MacBook). */
export const ABOUT_FINAL_WORD_SCALE_COMPACT = 0.52

export function aboutFinalWordScale(): number {
  if (typeof window === 'undefined') return ABOUT_FINAL_WORD_SCALE
  const compact = window.matchMedia('(max-width: 1512px) and (max-height: 920px)').matches
  return compact ? ABOUT_FINAL_WORD_SCALE_COMPACT : ABOUT_FINAL_WORD_SCALE
}

/**
 * Per-word emphasis on the settled headline, multiplied with the final scale
 * (order: SENIOR, FRONTEND, ENGINEER). Only the settled frame changes — the
 * centered intro cluster keeps its uniform size, and the words grow apart as
 * they shrink into place.
 */
export const ABOUT_FINAL_WORD_EMPHASIS = [1.07, 1.04, 1.09] as const

/** Settled scale for each headline word (index matches the words array). */
export function aboutFinalWordScaleAt(index: number, base = aboutFinalWordScale()): number {
  return base * (ABOUT_FINAL_WORD_EMPHASIS[index] ?? 1)
}

/** Timeline position (0–1) where the final shrink begins — during the split, not after. */
export const ABOUT_FINAL_SHRINK_START = 0.46

/** Share of the split phase before FRONTEND leaves center and joins SENIOR. */
export const ABOUT_FRONTEND_JOIN_DELAY = 0.26

/** Relative positions on the single scrubbed timeline (0–1). */
export const ABOUT_TIMELINE = {
  scaleRevealEnd: 0.22,
  introEnd: 0.3,
  splitStart: 0.3,
  splitEnd: 0.78,
  contentRevealStart: 0.52,
  contentRevealDuration: 0.24,
  /** Content is fully presented from here on. */
  settledStart: 0.86,
  /** Last storytelling tween ends here (final shrink + settle hold). */
  settledEnd: 0.9,
  /**
   * Timeline time where Skills begins rising. Keeps the original scroll
   * mapping of the story; settledEnd → storyEnd is a short settled hold.
   */
  storyEnd: 0.975,
} as const

/** Share of the About pin spent on storytelling; the rest is the Skills reveal. */
export const ABOUT_STORY_SHARE =
  ABOUT_SCROLL.pinViewportFactor /
  (ABOUT_SCROLL.pinViewportFactor + ABOUT_SCROLL.revealViewportFactor)

/** Total scrubbed timeline duration, story + reveal hold, on the 0–1 story scale. */
export const ABOUT_TIMELINE_DURATION = ABOUT_TIMELINE.storyEnd / ABOUT_STORY_SHARE

/** Story and reveal pin distances (px) for a viewport height. */
export function aboutPinDistances(viewportHeight: number) {
  const story = Math.max(
    ABOUT_SCROLL.minPinPx,
    viewportHeight * ABOUT_SCROLL.pinViewportFactor,
  )
  const reveal =
    (story / ABOUT_SCROLL.pinViewportFactor) * ABOUT_SCROLL.revealViewportFactor
  return { story, reveal, total: story + reveal }
}

/**
 * Whether a reveal progress change applies immediately instead of gliding:
 * on large jumps (flings, navigation), under reduced motion, and before the
 * first render.
 */
export function shouldSnapReveal(input: {
  from: number | null
  to: number
  reducedMotion: boolean
}): boolean {
  if (input.from == null || input.reducedMotion) return true
  return Math.abs(input.to - input.from) > ABOUT_SCROLL.revealSnapDelta
}

/** Scroll has left the reveal by more than the glide may trail behind. */
export function isRevealGlideOvershot(input: {
  scroll: number
  start: number
  end: number
  viewportHeight: number
}): boolean {
  const margin = input.viewportHeight * ABOUT_SCROLL.revealGlideOvershootViewport
  return input.scroll > input.end + margin || input.scroll < input.start - margin
}

/**
 * Skills translateY at the start of the reveal. Skills overlaps About by one
 * viewport in flow, so without a transform it would rise 1:1 with scroll over
 * a full viewport. Offsetting it by (viewport − reveal) and scrubbing to 0
 * keeps the full bottom → top travel inside the reveal distance and lands
 * Skills at the top exactly as the About pin releases.
 */
export function aboutRevealSkillsOffset(viewportHeight: number, revealPx: number): number {
  return Math.max(0, viewportHeight - revealPx)
}

/**
 * About pin progress (0–1 of the whole pin) for navigation to About: the
 * settled frame, before Skills starts rising over it.
 */
export const ABOUT_RETURN_PROGRESS = ABOUT_TIMELINE.settledStart / ABOUT_TIMELINE_DURATION

export function aboutContentRevealStart(): number {
  return ABOUT_TIMELINE.contentRevealStart
}
