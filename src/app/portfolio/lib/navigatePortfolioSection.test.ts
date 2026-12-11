// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {
    getAll: vi.fn(() => []),
  },
}))

import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  ABOUT_RETURN_PROGRESS,
  ABOUT_STORY_SHARE,
} from '../../../features/about/lib/aboutScrollConfig'
import {
  endPortfolioNavSession,
  isPortfolioNavSessionActive,
} from './portfolioNavSession'
import {
  navigatePortfolioSection,
  PORTFOLIO_NAVIGATE_EVENT,
  readTranslateY,
} from './navigatePortfolioSection'

describe('readTranslateY', () => {
  it('reads the reveal offset from computed 2D / 3D matrices', () => {
    expect(readTranslateY('none')).toBe(0)
    expect(readTranslateY('')).toBe(0)
    expect(readTranslateY('matrix(1, 0, 0, 1, 0, 360)')).toBe(360)
    expect(
      readTranslateY('matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 39.5, 0, 1)'),
    ).toBe(39.5)
  })
})

describe('navigatePortfolioSection', () => {
  beforeEach(() => {
    document.documentElement.className = ''
    document.body.innerHTML = ''
    endPortfolioNavSession()
    // Do not invoke the callback synchronously — the settle watcher would
    // otherwise recurse until "stable" and clear the session under test.
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn(() => 1),
    )
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      value: (query: string) => ({
        matches: query.includes('prefers-reduced-motion'),
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }),
    })
  })

  afterEach(() => {
    endPortfolioNavSession()
    vi.mocked(ScrollTrigger.getAll).mockReset()
    vi.mocked(ScrollTrigger.getAll).mockReturnValue([])
    vi.unstubAllGlobals()
  })

  it('refuses navigation while intro owns the viewport without announcing', () => {
    const scrollTo = vi.fn()
    window.scrollTo = scrollTo
    const onNavigate = vi.fn()
    window.addEventListener(PORTFOLIO_NAVIGATE_EVENT, onNavigate)

    expect(navigatePortfolioSection('contact')).toBe(false)
    expect(scrollTo).not.toHaveBeenCalled()
    expect(onNavigate).not.toHaveBeenCalled()
    expect(isPortfolioNavSessionActive()).toBe(false)

    window.removeEventListener(PORTFOLIO_NAVIGATE_EVENT, onNavigate)
  })

  it('does not announce or mutate state for missing destinations', () => {
    document.documentElement.classList.add('portfolio-native-scroll')
    const scrollTo = vi.fn()
    window.scrollTo = scrollTo
    const onNavigate = vi.fn()
    window.addEventListener(PORTFOLIO_NAVIGATE_EVENT, onNavigate)

    expect(navigatePortfolioSection('contact')).toBe(false)
    expect(onNavigate).not.toHaveBeenCalled()
    expect(scrollTo).not.toHaveBeenCalled()
    expect(isPortfolioNavSessionActive()).toBe(false)

    window.removeEventListener(PORTFOLIO_NAVIGATE_EVENT, onNavigate)
  })

  it('announces only after validation and scrolls to contact', () => {
    document.documentElement.classList.add('portfolio-native-scroll')
    document.body.innerHTML = '<section id="contact"></section>'
    const contact = document.getElementById('contact')!
    vi.spyOn(contact, 'getBoundingClientRect').mockReturnValue({
      top: 500,
      bottom: 900,
      left: 0,
      right: 0,
      width: 0,
      height: 400,
      x: 0,
      y: 500,
      toJSON: () => ({}),
    })
    Object.defineProperty(window, 'scrollY', {
      value: 200,
      configurable: true,
      writable: true,
    })
    const scrollTo = vi.fn()
    window.scrollTo = scrollTo
    const onNavigate = vi.fn()
    window.addEventListener(PORTFOLIO_NAVIGATE_EVENT, onNavigate)

    expect(navigatePortfolioSection('contact')).toBe(true)
    expect(onNavigate).toHaveBeenCalledTimes(1)
    expect(scrollTo).toHaveBeenCalledWith(
      expect.objectContaining({ top: 700, left: 0 }),
    )
    expect(isPortfolioNavSessionActive()).toBe(true)

    window.removeEventListener(PORTFOLIO_NAVIGATE_EVENT, onNavigate)
  })

  it('supports reverse navigation back to about', () => {
    document.documentElement.classList.add('portfolio-native-scroll')
    document.body.innerHTML =
      '<section class="about-section"></section><section id="contact"></section>'
    Object.defineProperty(window, 'scrollY', {
      value: 3000,
      configurable: true,
      writable: true,
    })
    const scrollTo = vi.fn()
    window.scrollTo = scrollTo

    expect(navigatePortfolioSection('about')).toBe(true)
    // Without an About ScrollTrigger, falls back to 0 / heading measurement.
    expect(scrollTo).toHaveBeenCalledWith(
      expect.objectContaining({ top: 0, left: 0 }),
    )
  })

  it('lands Skills navigation at the start of its settled hold, not the held position', () => {
    document.documentElement.classList.add('portfolio-native-scroll')
    document.body.innerHTML =
      '<div class="skills-scene-hold" data-skills-hold="on"><section id="expertise"></section></div>'
    const hold = document.querySelector<HTMLElement>('.skills-scene-hold')!
    const skills = document.getElementById('expertise')!
    const rect = (top: number) => ({
      top,
      bottom: top + 900,
      left: 0,
      right: 0,
      width: 0,
      height: 900,
      x: 0,
      y: top,
      toJSON: () => ({}),
    })
    // Scrolled past the hold: the container starts above; Skills sits at its end.
    vi.spyOn(hold, 'getBoundingClientRect').mockReturnValue(rect(-1500))
    vi.spyOn(skills, 'getBoundingClientRect').mockReturnValue(rect(-1230))
    Object.defineProperty(window, 'scrollY', {
      value: 5000,
      configurable: true,
      writable: true,
    })
    const scrollTo = vi.fn()
    window.scrollTo = scrollTo

    expect(navigatePortfolioSection('expertise')).toBe(true)
    expect(scrollTo).toHaveBeenCalledWith(
      expect.objectContaining({ top: 3500, left: 0 }),
    )
  })

  it('lands About navigation on the settled bio progress when a pin exists', () => {
    document.documentElement.classList.add('portfolio-native-scroll')
    document.body.innerHTML = '<section class="about-section"></section>'
    Object.defineProperty(window, 'scrollY', {
      value: 4000,
      configurable: true,
      writable: true,
    })
    const scrollTo = vi.fn()
    window.scrollTo = scrollTo

    const about = document.querySelector('.about-section')
    vi.mocked(ScrollTrigger.getAll).mockReturnValue([
      { trigger: about, start: 100, end: 1100 } as never,
    ])

    expect(navigatePortfolioSection('about')).toBe(true)
    // Settled frame, before the Skills reveal: 100 + 1000 * ABOUT_RETURN_PROGRESS
    expect(scrollTo).toHaveBeenCalledWith(
      expect.objectContaining({ top: 100 + 1000 * ABOUT_RETURN_PROGRESS, left: 0 }),
    )
    expect(ABOUT_RETURN_PROGRESS).toBeLessThan(ABOUT_STORY_SHARE)
  })

  it('lands Projects navigation safely past ownership threshold, before exit', async () => {
    document.documentElement.classList.add('portfolio-native-scroll')
    document.body.innerHTML = '<section id="projects"></section>'
    Object.defineProperty(window, 'scrollY', {
      value: 0,
      configurable: true,
      writable: true,
    })
    const scrollTo = vi.fn()
    window.scrollTo = scrollTo

    const projects = document.getElementById('projects')
    vi.mocked(ScrollTrigger.getAll).mockReturnValue([
      { trigger: projects, start: 1000, end: 3000 } as never,
    ])

    const {
      projectsNavLandingProgress,
      projectsNavReadyProgress,
      projectsExitStartsAt,
      projectsTimelineDuration,
    } = await import('../../../features/projects/lib/projectsScrollConfig')
    const landing = projectsNavLandingProgress()
    const ready = projectsNavReadyProgress()
    const exitStart = projectsExitStartsAt() / projectsTimelineDuration()
    const expected = 1000 + (3000 - 1000) * landing

    expect(landing).toBeGreaterThan(ready)
    expect(landing).toBeLessThan(exitStart)
    expect(navigatePortfolioSection('projects')).toBe(true)
    expect(scrollTo).toHaveBeenCalledWith(
      expect.objectContaining({ top: expected, left: 0 }),
    )
  })

  describe('Experience', () => {
    const rect = (top: number) => ({
      top,
      bottom: top + 2400,
      left: 0,
      right: 0,
      width: 0,
      height: 2400,
      x: 0,
      y: top,
      toJSON: () => ({}),
    })

    function navigateToExperience(scrollY: number) {
      document.documentElement.classList.add('portfolio-native-scroll')
      Object.defineProperty(window, 'scrollY', {
        value: scrollY,
        configurable: true,
        writable: true,
      })
      const scrollTo = vi.fn()
      window.scrollTo = scrollTo
      expect(navigatePortfolioSection('experience')).toBe(true)
      return scrollTo
    }

    it('lands on the flow top of a static Experience', () => {
      document.body.innerHTML =
        '<div class="portfolio-scene-stack"><section id="experience"></section></div>'
      vi.spyOn(document.getElementById('experience')!, 'getBoundingClientRect')
        .mockReturnValue(rect(1200))

      expect(navigateToExperience(800)).toHaveBeenCalledWith(
        expect.objectContaining({ top: 2000, left: 0 }),
      )
    })

    it('measures the pin spacer, not the fixed element, from Projects', () => {
      document.body.innerHTML =
        '<div class="portfolio-scene-stack"><div class="pin-spacer"><section id="experience"></section></div></div>'
      const spacer = document.querySelector<HTMLElement>('.pin-spacer')!
      const experience = document.getElementById('experience')!
      // Pinned (position: fixed) with its last viewport showing under Projects:
      // its own rect is viewport-relative; the spacer keeps the flow slot.
      vi.spyOn(experience, 'getBoundingClientRect').mockReturnValue(rect(-1500))
      vi.spyOn(spacer, 'getBoundingClientRect').mockReturnValue(rect(-2600))

      // Flow top = 9000 − 2600, not 9000 − 1500.
      expect(navigateToExperience(9000)).toHaveBeenCalledWith(
        expect.objectContaining({ top: 6400, left: 0 }),
      )
    })

    it('ignores the About reveal transform on the scene stack', () => {
      document.body.innerHTML =
        '<div class="portfolio-scene-stack" style="transform: matrix(1, 0, 0, 1, 0, 360)"><section id="experience"></section></div>'
      // Mid-reveal: the stack (and Experience inside it) sits 360px lower.
      vi.spyOn(document.getElementById('experience')!, 'getBoundingClientRect')
        .mockReturnValue(rect(2660))

      expect(navigateToExperience(1500)).toHaveBeenCalledWith(
        expect.objectContaining({ top: 3800, left: 0 }),
      )
    })
  })
})
