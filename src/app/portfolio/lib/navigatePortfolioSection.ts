import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ABOUT_RETURN_PROGRESS } from '../../../features/about/lib/aboutScrollConfig'
import { projectsNavLandingProgress } from '../../../features/projects/lib/projectsScrollConfig'
import {
  beginPortfolioNavSession,
  endPortfolioNavSession,
} from './portfolioNavSession'
import {
  findPortfolioSection,
  type PortfolioSectionId,
} from './portfolioSections'

export const PORTFOLIO_NAVIGATE_EVENT = 'portfolio-navigate'

export type PortfolioNavigateDetail = {
  sectionId: Exclude<PortfolioSectionId, 'intro'>
}

export type NavigableSectionId = Exclude<PortfolioSectionId, 'intro'>

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

function readScrollY() {
  return window.scrollY || document.documentElement.scrollTop || 0
}

function writeScrollY(y: number, smooth: boolean) {
  window.scrollTo({
    top: Math.max(0, y),
    left: 0,
    behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'auto',
  })
}

/** translateY of a computed `matrix(...)` / `matrix3d(...)` transform (0 for none). */
export function readTranslateY(transform: string | null | undefined): number {
  const match = transform?.match(/^matrix(3d)?\((.+)\)$/)
  if (!match) return 0
  const values = match[2].split(',').map((v) => Number.parseFloat(v))
  const y = match[1] ? values[13] : values[5]
  return Number.isFinite(y) ? y : 0
}

/**
 * Document Y of an element's layout (flow) top.
 * - Pinned scenes (Experience under Projects) are measured by
 *   their pin-spacer, which keeps the flow slot while the element is fixed.
 * - Skills is measured by its settled-hold container: while sticky (or after
 *   the hold) its own rect is offset from the flow slot.
 * - The About → Skills reveal scrubs a translateY on the scene stack; ignore
 *   it so navigation lands on the final position, not the mid-reveal one.
 */
function readFlowTopY(el: Element): number {
  const parent = el.parentElement
  const box =
    parent?.classList.contains('pin-spacer') ||
    parent?.classList.contains('skills-scene-hold')
      ? parent
      : el
  const stack = el.closest('.portfolio-scene-stack')
  const offset = stack ? readTranslateY(getComputedStyle(stack).transform) : 0
  return box.getBoundingClientRect().top - offset + readScrollY()
}

function findScrollTriggerFor(el: Element | null): ScrollTrigger | undefined {
  if (!el) return undefined
  return ScrollTrigger.getAll().find((trigger) => trigger.trigger === el)
}

function announceNavigation(sectionId: NavigableSectionId) {
  window.dispatchEvent(
    new CustomEvent<PortfolioNavigateDetail>(PORTFOLIO_NAVIGATE_EVENT, {
      detail: { sectionId },
    }),
  )
}

function resolveTargetY(sectionId: NavigableSectionId): number | null {
  if (sectionId === 'about') {
    const about = document.querySelector('.about-section')
    if (!about && !document.getElementById('about-heading')) return null
    const st = findScrollTriggerFor(about)
    // Land on settled About (bio visible), not the early SENIOR/FRONTEND type frame
    // and not Intro scrollY=0.
    if (st && Number.isFinite(st.start) && Number.isFinite(st.end)) {
      return st.start + (st.end - st.start) * ABOUT_RETURN_PROGRESS
    }
    const heading = document.getElementById('about-heading')
    if (heading) {
      return Math.max(0, heading.getBoundingClientRect().top + readScrollY() - 72)
    }
    return 0
  }

  if (sectionId === 'expertise') {
    const skills = document.getElementById('expertise')
    if (!skills) return null
    return Math.max(0, readFlowTopY(skills))
  }

  if (sectionId === 'projects') {
    const projects = document.getElementById('projects')
    if (!projects) return null
    const st = findScrollTriggerFor(projects)
    if (st && Number.isFinite(st.start) && Number.isFinite(st.end)) {
      // Land safely inside Projects ownership (past threshold, before exit).
      const landing = projectsNavLandingProgress()
      return st.start + (st.end - st.start) * landing
    }
    return Math.max(0, readFlowTopY(projects))
  }

  const entry = findPortfolioSection(sectionId)
  if (!entry) return null
  const el = document.getElementById(entry.targetId)
  if (!el) return null
  // Experience may be pinned under Projects or translated by the About reveal.
  return Math.max(0, readFlowTopY(el))
}

/**
 * Programmatic section navigation that respects intro capture and pin spacers.
 * Validates the destination before announcing or mutating Skills handoff state.
 * Owns scroll until settle or user interrupt so Skills handoff cannot compete.
 */
export function navigatePortfolioSection(
  sectionId: NavigableSectionId,
): boolean {
  if (!document.documentElement.classList.contains('portfolio-native-scroll')) {
    return false
  }

  const targetY = resolveTargetY(sectionId)
  if (targetY == null || !Number.isFinite(targetY)) {
    return false
  }

  beginPortfolioNavSession(sectionId, targetY)
  // Announce only after validation — handoff updates phase / kills aligns.
  announceNavigation(sectionId)
  writeScrollY(targetY, true)

  // If write was a no-op (already there), release ownership immediately.
  if (Math.abs(readScrollY() - targetY) <= 8) {
    endPortfolioNavSession()
  }

  return true
}
