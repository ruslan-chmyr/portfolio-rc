import {
  isProjectsNavOwned,
  isProjectsSceneActive,
} from '../../../shared/scene/portfolioScene'
import type { PortfolioSectionId } from './portfolioSections'

/**
 * While the About → Skills layered reveal is live, Skills owns the chrome only
 * once its top reaches the viewport top (it fully covers About). Matches the
 * Skills handoff's settle tolerance so chrome and scene agree on "covered".
 */
export const SKILLS_COVER_TOLERANCE_PX = 6

function readAboutRevealActive(): boolean {
  return Boolean(
    document.querySelector('.about-section.about-section--reveal-pin'),
  )
}

const ROOT_NATIVE_SCROLL = 'portfolio-native-scroll'

export type DetectActivePortfolioSectionInput = {
  nativeScroll?: boolean
  /** True once the Projects wipe is nearly complete (chrome ownership). */
  projectsNavOwned?: boolean
  /** True while the Projects pin/scrub is active (may be mid-wipe). */
  projectsSceneActive?: boolean
  /**
   * Projects overlaps Experience by a viewport in scroll mode, so its section
   * top crosses the probe before the wipe starts — ownership flags decide.
   */
  projectsScrollMode?: boolean
  skillsHandoffPhase?: string | null
  /**
   * True while About pins and Skills rises over it. Skills then becomes active
   * only when it covers the viewport — not at the early geometry probe.
   */
  aboutRevealActive?: boolean
  /** Sorted by document order; tops are getBoundingClientRect().top */
  sectionTops?: Partial<Record<Exclude<PortfolioSectionId, 'intro'>, number>>
  viewportHeight?: number
}

function readSkillsHandoffPhase(): string | null {
  const skills = document.getElementById('expertise')
  return skills?.dataset.skillsHandoff ?? null
}

function readSectionTop(id: string): number | null {
  const el = document.getElementById(id)
  if (!el) return null
  return el.getBoundingClientRect().top
}

/**
 * Priority-based active section. Scene ownership beats raw geometry for
 * pinned Skills/Projects; avoids scrollY percentage ranges.
 */
export function detectActivePortfolioSection(
  input: DetectActivePortfolioSectionInput = {},
): PortfolioSectionId {
  const nativeScroll =
    input.nativeScroll ??
    (typeof document !== 'undefined' &&
      document.documentElement.classList.contains(ROOT_NATIVE_SCROLL))

  if (!nativeScroll) return 'intro'

  const projectsOwned =
    input.projectsNavOwned ??
    (typeof document !== 'undefined' && isProjectsNavOwned())

  if (projectsOwned) return 'projects'

  const projectsScene =
    input.projectsSceneActive ??
    (typeof document !== 'undefined' && isProjectsSceneActive())

  // Mid-wipe: Projects pin is active but the panel is not finished — keep
  // Experience chrome (Experience is held under the wipe).
  if (projectsScene) return 'experience'

  const handoff =
    input.skillsHandoffPhase ??
    (typeof document !== 'undefined' ? readSkillsHandoffPhase() : null)

  // Skills covers the viewport. While it is still rising over About
  // ('revealing'), the geometry probe below decides.
  if (handoff === 'settled') {
    return 'expertise'
  }

  const viewportHeight =
    input.viewportHeight ??
    (typeof window !== 'undefined' ? window.innerHeight : 800)
  const probe = viewportHeight * 0.35

  const aboutRevealActive =
    input.aboutRevealActive ??
    (typeof document !== 'undefined' && readAboutRevealActive())

  const tops =
    input.sectionTops ??
    ({
      about: readSectionTop('about') ?? readSectionTop('about-heading') ?? 0,
      expertise: readSectionTop('expertise') ?? Number.POSITIVE_INFINITY,
      projects: readSectionTop('projects') ?? Number.POSITIVE_INFINITY,
      experience: readSectionTop('experience') ?? Number.POSITIVE_INFINITY,
      contact: readSectionTop('contact') ?? Number.POSITIVE_INFINITY,
    } satisfies Partial<
      Record<Exclude<PortfolioSectionId, 'intro'>, number>
    >)

  const projectsScrollMode =
    input.projectsScrollMode ??
    (typeof document !== 'undefined' &&
      document.getElementById('projects')?.dataset.projectsMotion === 'scroll')

  const order: Exclude<PortfolioSectionId, 'intro'>[] = [
    'contact',
    'projects',
    'experience',
    'expertise',
    'about',
  ]

  for (const id of order) {
    if (id === 'projects' && projectsScrollMode) continue
    const top = tops[id]
    if (top == null || !Number.isFinite(top)) continue
    const threshold =
      id === 'expertise' && aboutRevealActive ? SKILLS_COVER_TOLERANCE_PX : probe
    if (top <= threshold) return id
  }

  return 'about'
}
