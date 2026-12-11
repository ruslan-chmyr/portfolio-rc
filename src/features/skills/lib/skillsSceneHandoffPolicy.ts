/**
 * Pure decision helpers for the About → Skills layered reveal.
 * Skills rises over the pinned About frame on native scroll; the controller
 * only reads geometry and maps it to a phase (it never writes scroll).
 */

export type SkillsHandoffPhase = 'idle' | 'revealing' | 'settled' | 'passed'

export const SKILLS_HANDOFF = {
  /** How close to 0 counts as Skills fully covering the viewport. */
  settleTolerancePx: 6,
  /** Skills has scrolled above the viewport top (handing over to Experience). */
  passedTopPx: -24,
  /**
   * Skills top (as a share of viewport height) where the one-shot content
   * entrance starts — partway through the rise so it lands as Skills settles.
   */
  entranceTopFactor: 0.6,
  /**
   * Settled hold (viewport heights of scroll) once Skills fully covers the
   * viewport: Skills stays sticky at the top for this distance, then releases
   * into normal flow and Experience follows by native scroll (no overlap).
   */
  settledHoldViewportFactor: 0.6,
  mobileMaxWidthPx: 960,
  /** Experience (scrolling in below Skills) this high in the viewport owns the scene. */
  laterSceneBlockTopFactor: 0.88,
} as const

export type SkillsHandoffGeometry = {
  skillsTop: number
  viewportHeight: number
  /** Experience (the next scene) already covers most of the viewport. */
  laterSceneActive: boolean
}

export function resolveSkillsHandoffPhase(input: SkillsHandoffGeometry): SkillsHandoffPhase {
  const { skillsTop, viewportHeight, laterSceneActive } = input
  if (laterSceneActive) return 'passed'
  if (skillsTop <= SKILLS_HANDOFF.passedTopPx) return 'passed'
  if (skillsTop <= SKILLS_HANDOFF.settleTolerancePx) return 'settled'
  if (skillsTop < viewportHeight) return 'revealing'
  return 'idle'
}

/** True once Skills has risen far enough for its content entrance to begin. */
export function shouldStartSkillsEntrance(input: SkillsHandoffGeometry): boolean {
  if (input.laterSceneActive) return true
  return input.skillsTop <= input.viewportHeight * SKILLS_HANDOFF.entranceTopFactor
}

export type SkillsEntranceDecision =
  | { kind: 'skip' }
  | { kind: 'instant' }
  | { kind: 'full' }

export function decideSkillsEntrance(input: {
  hasPlayed: boolean
  reducedMotion: boolean
  isMobile: boolean
  sceneRevealed: boolean
}): SkillsEntranceDecision {
  if (input.hasPlayed) return { kind: 'skip' }
  if (input.reducedMotion || input.isMobile) return { kind: 'instant' }
  if (!input.sceneRevealed) return { kind: 'skip' }
  return { kind: 'full' }
}

/** CSS length for the settled hold distance (desktop scene only). */
export function skillsSettledHoldLength(
  factor: number = SKILLS_HANDOFF.settledHoldViewportFactor,
): string {
  const clamped = Math.min(1, Math.max(0, factor))
  return `${Math.round(clamped * 1000) / 10}vh`
}
