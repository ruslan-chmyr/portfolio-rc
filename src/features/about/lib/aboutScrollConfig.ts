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
