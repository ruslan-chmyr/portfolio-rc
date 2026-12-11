// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const timelineApi = {
  fromTo: vi.fn().mockReturnThis(),
  to: vi.fn().mockReturnThis(),
  progress: vi.fn(() => 0),
  scrollTrigger: { progress: 0, update: vi.fn() },
}

const gsapSet = vi.fn()

vi.mock('gsap', () => {
  const timeline = vi.fn(() => timelineApi)
  const context = vi.fn((fn: () => void) => {
    fn()
    return { revert: vi.fn() }
  })
  return {
    default: {
      registerPlugin: vi.fn(),
      set: (...args: unknown[]) => gsapSet(...args),
      context,
      timeline,
    },
  }
})

vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {
    refresh: vi.fn(),
    create: vi.fn(() => ({ kill: vi.fn() })),
  },
}))

import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { isProjectsNavOwned } from '../../../shared/scene/portfolioScene'
import { createProjectsScrollController } from './createProjectsScrollController'

function mountProjectsDom(options?: { withSkills?: boolean; withExperience?: boolean }) {
  if (options?.withSkills) {
    const skills = document.createElement('section')
    skills.id = 'expertise'
    skills.dataset.skillsEntrance = 'pending'
    skills.innerHTML = `
      <div class="skills-section__shell">
        <div class="skills-section__keyboard-panel"></div>
        <aside class="skills-section__stories-panel"></aside>
      </div>
    `
    document.body.append(skills)
  }

  if (options?.withExperience) {
    const experience = document.createElement('section')
    experience.id = 'experience'
    experience.className = 'experience-section'
    experience.innerHTML = `<div class="experience-section__motion"><div class="experience-section__inner"></div></div>`
    document.body.append(experience)
  }

  const section = document.createElement('section')
  section.className = 'projects-section'
  section.id = 'projects'
  section.setAttribute('aria-label', 'Selected Projects')
  section.innerHTML = `
    <div class="projects-section__pin">
      <div class="projects-section__panel"></div>
    </div>
  `
  document.body.append(section)
  const pin = section.querySelector<HTMLElement>('.projects-section__pin')!
  const panel = section.querySelector<HTMLElement>('.projects-section__panel')!
  return { section, pin, panel }
}

describe('createProjectsScrollController', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    )
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((cb: FrameRequestCallback) => {
        cb(0)
        return 1
      }),
    )
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
  })

  afterEach(() => {
    document.body.innerHTML = ''
    delete document.documentElement.dataset.projectsScene
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('builds a scrubbed timeline and cleans up on dispose', () => {
    const { section, pin, panel } = mountProjectsDom()
    const controller = createProjectsScrollController({ section, pin, panel })

    expect(section.dataset.projectsMotion).toBe('scroll')
    expect(timelineApi.fromTo).toHaveBeenCalled()
    expect(ScrollTrigger.refresh).toHaveBeenCalled()

    controller.dispose()
    expect(section.dataset.projectsMotion).toBeUndefined()
    expect(panel.style.willChange).toBe('')
  })

  it('flies the panel in diagonally on the exit vector reversed, X and Y together', () => {
    const { section, pin, panel } = mountProjectsDom()
    createProjectsScrollController({ section, pin, panel }).dispose()

    const entrance = timelineApi.fromTo.mock.calls.find((call) => call[0] === panel)
    expect(entrance).toBeDefined()
    const [, from, to, position] = entrance as [Element, Record<string, number>, Record<string, number>, number]
    expect(from).toMatchObject({ xPercent: 72, yPercent: 118 })
    expect(to).toMatchObject({ xPercent: 0, yPercent: 0 })
    expect(position).toBe(0)

    const exit = timelineApi.to.mock.calls.find(
      (call) => call[0] === panel && (call[1] as { xPercent?: number }).xPercent !== undefined,
    )
    expect(exit?.[1]).toMatchObject({ xPercent: -72, yPercent: -118 })
  })

  it('keeps Projects nav until the scrub-smoothed exit has finished rendering', () => {
    const { section, pin, panel } = mountProjectsDom()
    const controller = createProjectsScrollController({ section, pin, panel })
    const vars = vi.mocked(gsap.timeline).mock.calls.at(-1)![0] as {
      scrollTrigger: { onUpdate: (self: { isActive: boolean; progress: number }) => void }
    }
    const onUpdate = vars.scrollTrigger.onUpdate

    // Scroll has passed the pin end, but the panel is still flying out.
    timelineApi.progress.mockReturnValue(0.9)
    onUpdate({ isActive: false, progress: 1 })
    expect(isProjectsNavOwned()).toBe(true)

    // Rendered exit complete → Contact may take the nav.
    timelineApi.progress.mockReturnValue(1)
    onUpdate({ isActive: false, progress: 1 })
    expect(isProjectsNavOwned()).toBe(false)

    // Max scroll a pixel short of the pin end (Contact flush at the top):
    // the scene counts as finished, so Contact can take the nav.
    timelineApi.progress.mockReturnValue(0.9996)
    onUpdate({ isActive: true, progress: 0.9996 })
    expect(isProjectsNavOwned()).toBe(false)
    expect(document.documentElement.dataset.projectsScene).toBeUndefined()

    // Before the panel has arrived, Projects never owns the nav.
    timelineApi.progress.mockReturnValue(0.1)
    onUpdate({ isActive: true, progress: 0.1 })
    expect(isProjectsNavOwned()).toBe(false)

    controller.dispose()
    timelineApi.progress.mockReturnValue(0)
  })

  it('clears the book stage marker on dispose', () => {
    const { section, pin, panel } = mountProjectsDom()
    document.documentElement.setAttribute('data-projects-stage', 'book')
    createProjectsScrollController({ section, pin, panel }).dispose()
    expect(document.documentElement.hasAttribute('data-projects-stage')).toBe(false)
  })

  it('holds Experience (not Skills) under the wipe and never touches Skills', () => {
    const { section, pin, panel } = mountProjectsDom({ withSkills: true, withExperience: true })
    createProjectsScrollController({ section, pin, panel }).dispose()

    const experience = document.getElementById('experience')
    const skills = document.getElementById('expertise')
    const creates = vi.mocked(ScrollTrigger.create).mock.calls.map(
      (call) => call[0] as { trigger?: Element; start?: string; pin?: unknown; pinSpacing?: boolean },
    )
    expect(creates).toContainEqual(
      expect.objectContaining({
        trigger: experience,
        start: 'bottom bottom',
        pin: true,
        pinSpacing: false,
      }),
    )
    expect(creates.some((vars) => vars.trigger === skills)).toBe(false)

    const touchesSkills = [...gsapSet.mock.calls, ...timelineApi.fromTo.mock.calls, ...timelineApi.to.mock.calls].some(
      (call) => {
        const targets = Array.isArray(call[0]) ? call[0] : [call[0]]
        return targets.some((node) => node instanceof Element && Boolean(skills?.contains(node)))
      },
    )
    expect(touchesSkills).toBe(false)
  })

  it('fades Experience content but never animates its layout during the scrub', () => {
    const { section, pin, panel } = mountProjectsDom({ withExperience: true })
    createProjectsScrollController({ section, pin, panel }).dispose()

    const motion = document.querySelector('.experience-section__motion')
    const experience = document.getElementById('experience')
    const layoutTween = [...timelineApi.fromTo.mock.calls, ...timelineApi.to.mock.calls].some(
      (call) => call[0] === motion || call[0] === experience,
    )
    expect(layoutTween).toBe(false)

    // Content under the panel fades by opacity only — never layout.
    const inner = document.querySelector('.experience-section__inner')
    const innerCalls = timelineApi.fromTo.mock.calls.filter((call) => call[0] === inner)
    expect(innerCalls).toHaveLength(1)
    const [, from, to] = innerCalls[0]! as unknown as [unknown, object, Record<string, unknown>]
    expect(Object.keys(from)).toEqual(['autoAlpha'])
    expect(Object.keys(to).filter((key) => !['duration', 'immediateRender'].includes(key))).toEqual([
      'autoAlpha',
    ])

    const marginTween = gsapSet.mock.calls.some((call) => {
      const vars = call[1] as { marginTop?: number; clearProps?: string } | undefined
      return (
        call[0] === motion &&
        (vars?.marginTop !== undefined ||
          Boolean(vars?.clearProps?.includes('marginTop')))
      )
    })
    expect(marginTween).toBe(false)
  })

  it('coalesces refresh after portfolio scroll handoff', () => {
    const frames: FrameRequestCallback[] = []
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((cb: FrameRequestCallback) => {
        frames.push(cb)
        return frames.length
      }),
    )

    const { section, pin, panel } = mountProjectsDom()
    const controller = createProjectsScrollController({ section, pin, panel })
    expect(frames.length).toBeGreaterThan(0)
    const before = vi.mocked(ScrollTrigger.refresh).mock.calls.length

    // Flush the mount refresh, then fire two handoffs in one frame.
    frames.splice(0).forEach((cb) => cb(0))
    const afterMount = vi.mocked(ScrollTrigger.refresh).mock.calls.length
    expect(afterMount).toBeGreaterThan(before)

    window.dispatchEvent(new CustomEvent('portfolio-scroll-handoff'))
    window.dispatchEvent(new CustomEvent('portfolio-scroll-handoff'))
    expect(frames).toHaveLength(1)
    frames[0]?.(0)
    expect(vi.mocked(ScrollTrigger.refresh).mock.calls.length).toBe(
      afterMount + 1,
    )

    controller.dispose()
  })

  it('clears the projects scene marker on dispose', () => {
    const { section, pin, panel } = mountProjectsDom()
    document.documentElement.dataset.projectsScene = 'active'
    const controller = createProjectsScrollController({ section, pin, panel })
    controller.dispose()
    expect(document.documentElement.dataset.projectsScene).toBeUndefined()
  })

  it('does not clear pending Skills entrance props on dispose', () => {
    const { section, pin, panel } = mountProjectsDom({ withSkills: true })
    const keyboard = document.querySelector('.skills-section__keyboard-panel')!
    gsapSet.mockClear()

    createProjectsScrollController({ section, pin, panel }).dispose()

    const clearedSkills = gsapSet.mock.calls.some((call) => {
      const vars = call[1] as { clearProps?: string } | undefined
      return (
        Boolean(vars?.clearProps?.includes('opacity')) &&
        (call[0] === keyboard ||
          (Array.isArray(call[0]) && call[0].includes(keyboard)))
      )
    })
    expect(clearedSkills).toBe(false)
  })
})
