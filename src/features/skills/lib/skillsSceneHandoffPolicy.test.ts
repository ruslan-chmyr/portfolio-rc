import { describe, expect, it } from 'vitest'
import {
  decideSkillsEntrance,
  resolveSkillsHandoffPhase,
  shouldStartSkillsEntrance,
  SKILLS_HANDOFF,
  skillsSettledHoldLength,
} from './skillsSceneHandoffPolicy'

const vh = 900
const geometry = (skillsTop: number, laterSceneActive = false) => ({
  skillsTop,
  viewportHeight: vh,
  laterSceneActive,
})

describe('resolveSkillsHandoffPhase', () => {
  it('is idle until Skills enters from the viewport bottom', () => {
    expect(resolveSkillsHandoffPhase(geometry(vh))).toBe('idle')
    expect(resolveSkillsHandoffPhase(geometry(vh + 400))).toBe('idle')
  })

  it('is revealing while Skills rises over the pinned About frame', () => {
    expect(resolveSkillsHandoffPhase(geometry(vh - 1))).toBe('revealing')
    expect(resolveSkillsHandoffPhase(geometry(SKILLS_HANDOFF.settleTolerancePx + 1))).toBe(
      'revealing',
    )
  })

  it('settles at the top within tolerance and passes once above it', () => {
    expect(resolveSkillsHandoffPhase(geometry(0))).toBe('settled')
    expect(resolveSkillsHandoffPhase(geometry(SKILLS_HANDOFF.settleTolerancePx))).toBe(
      'settled',
    )
    expect(resolveSkillsHandoffPhase(geometry(SKILLS_HANDOFF.passedTopPx))).toBe('passed')
  })

  it('treats an active later scene as passed even with Skills pinned at 0', () => {
    expect(resolveSkillsHandoffPhase(geometry(0, true))).toBe('passed')
  })
})

describe('shouldStartSkillsEntrance', () => {
  it('starts partway through the rise, not at first peek', () => {
    const threshold = vh * SKILLS_HANDOFF.entranceTopFactor
    expect(shouldStartSkillsEntrance(geometry(vh - 20))).toBe(false)
    expect(shouldStartSkillsEntrance(geometry(threshold + 1))).toBe(false)
    expect(shouldStartSkillsEntrance(geometry(threshold))).toBe(true)
    expect(shouldStartSkillsEntrance(geometry(0))).toBe(true)
  })

  it('starts immediately when landing past Skills (deep links into later scenes)', () => {
    expect(shouldStartSkillsEntrance(geometry(vh * 2, true))).toBe(true)
  })
})

describe('decideSkillsEntrance', () => {
  it('plays once once Skills has risen on desktop', () => {
    expect(
      decideSkillsEntrance({
        hasPlayed: false,
        reducedMotion: false,
        isMobile: false,
        sceneRevealed: true,
      }),
    ).toEqual({ kind: 'full' })
  })

  it('skips replays and waits for the reveal', () => {
    expect(
      decideSkillsEntrance({
        hasPlayed: true,
        reducedMotion: false,
        isMobile: false,
        sceneRevealed: true,
      }),
    ).toEqual({ kind: 'skip' })
    expect(
      decideSkillsEntrance({
        hasPlayed: false,
        reducedMotion: false,
        isMobile: false,
        sceneRevealed: false,
      }),
    ).toEqual({ kind: 'skip' })
  })

  it('uses instant reveal for mobile / reduced motion', () => {
    expect(
      decideSkillsEntrance({
        hasPlayed: false,
        reducedMotion: true,
        isMobile: false,
        sceneRevealed: true,
      }),
    ).toEqual({ kind: 'instant' })
    expect(
      decideSkillsEntrance({
        hasPlayed: false,
        reducedMotion: false,
        isMobile: true,
        sceneRevealed: true,
      }),
    ).toEqual({ kind: 'instant' })
  })
})

describe('skillsSettledHoldLength', () => {
  it('defaults to a short ~0.3 viewport settled hold', () => {
    expect(SKILLS_HANDOFF.settledHoldViewportFactor).toBe(0.3)
    expect(skillsSettledHoldLength()).toBe('30vh')
  })

  it('clamps to a sane range so the hold can never become an excessive pin', () => {
    expect(skillsSettledHoldLength(-1)).toBe('0vh')
    expect(skillsSettledHoldLength(4)).toBe('100vh')
    expect(skillsSettledHoldLength(0.25)).toBe('25vh')
  })

  it('stays settled while Skills is held at the top', () => {
    expect(resolveSkillsHandoffPhase(geometry(0))).toBe('settled')
  })
})
