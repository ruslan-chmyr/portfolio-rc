import { describe, expect, it } from 'vitest'
import {
  detectActivePortfolioSection,
  SKILLS_COVER_TOLERANCE_PX,
} from './detectActivePortfolioSection'

describe('detectActivePortfolioSection', () => {
  it('reports intro when native scroll is off', () => {
    expect(
      detectActivePortfolioSection({
        nativeScroll: false,
        sectionTops: { about: 0 },
      }),
    ).toBe('intro')
  })

  it('prefers projects nav ownership over skills geometry', () => {
    expect(
      detectActivePortfolioSection({
        nativeScroll: true,
        projectsNavOwned: true,
        skillsHandoffPhase: 'settled',
        sectionTops: {
          about: -800,
          expertise: 0,
          projects: 0,
          experience: 900,
          contact: 1600,
        },
      }),
    ).toBe('projects')
  })

  it('keeps Experience while the Projects wipe has not reached nav ownership', () => {
    // Experience is held under the wipe; Projects/Experience tops are both ≈ 0.
    expect(
      detectActivePortfolioSection({
        nativeScroll: true,
        projectsNavOwned: false,
        projectsSceneActive: true,
        skillsHandoffPhase: 'passed',
        sectionTops: {
          about: -4000,
          expertise: -3000,
          experience: -1800,
          projects: 0,
          contact: 2400,
        },
      }),
    ).toBe('experience')
  })

  it('ignores the overlapping Projects top in scroll mode until it owns the scene', () => {
    const detect = (projectsScrollMode: boolean) =>
      detectActivePortfolioSection({
        nativeScroll: true,
        projectsNavOwned: false,
        projectsSceneActive: false,
        projectsScrollMode,
        skillsHandoffPhase: 'passed',
        viewportHeight: 1000,
        sectionTops: {
          about: -4000,
          expertise: -3000,
          experience: -1500,
          projects: 100,
          contact: 2400,
        },
      })
    expect(detect(true)).toBe('experience')
    expect(detect(false)).toBe('projects')
  })

  it('uses skills handoff settled phase before geometry', () => {
    expect(
      detectActivePortfolioSection({
        nativeScroll: true,
        projectsNavOwned: false,
        skillsHandoffPhase: 'settled',
        sectionTops: {
          about: -400,
          expertise: 0,
          projects: 800,
          experience: 1600,
          contact: 2400,
        },
      }),
    ).toBe('expertise')
  })

  it('uses the geometry probe for Skills when no About reveal is pinned', () => {
    const detect = (expertiseTop: number) =>
      detectActivePortfolioSection({
        nativeScroll: true,
        projectsNavOwned: false,
        projectsSceneActive: false,
        aboutRevealActive: false,
        skillsHandoffPhase: null,
        viewportHeight: 1000,
        sectionTops: {
          about: -2000,
          expertise: expertiseTop,
          projects: 2000,
          experience: 3000,
          contact: 4000,
        },
      })
    expect(detect(600)).toBe('about')
    expect(detect(200)).toBe('expertise')
  })

  it('keeps About through the whole reveal; Skills owns only once it covers About', () => {
    const detect = (expertiseTop: number, phase: string | null = 'revealing') =>
      detectActivePortfolioSection({
        nativeScroll: true,
        projectsNavOwned: false,
        projectsSceneActive: false,
        aboutRevealActive: true,
        skillsHandoffPhase: phase,
        viewportHeight: 1000,
        sectionTops: {
          about: 0,
          expertise: expertiseTop,
          projects: 2000,
          experience: 3000,
          contact: 4000,
        },
      })
    // Rising (and reversing back) over About — horizontal About chrome stays.
    expect(detect(900)).toBe('about')
    expect(detect(200)).toBe('about')
    expect(detect(SKILLS_COVER_TOLERANCE_PX + 1)).toBe('about')
    // Covered: top at the viewport top (tablet band has no handoff phase).
    expect(detect(SKILLS_COVER_TOLERANCE_PX, null)).toBe('expertise')
    expect(detect(0, 'settled')).toBe('expertise')
    expect(detect(-400, 'passed')).toBe('expertise')
  })

  it('picks the deepest section whose top crossed the probe', () => {
    expect(
      detectActivePortfolioSection({
        nativeScroll: true,
        projectsNavOwned: false,
        skillsHandoffPhase: 'passed',
        viewportHeight: 1000,
        projectsScrollMode: false,
        sectionTops: {
          about: -2000,
          expertise: -1200,
          experience: -800,
          projects: 100,
          contact: 900,
        },
      }),
    ).toBe('projects')
  })
})
