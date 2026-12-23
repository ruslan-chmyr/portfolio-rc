// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

type TriggerVars = {
  trigger: Element
  start: string
  end: string
  endTrigger?: Element
  onUpdate: () => void
  onToggle: () => void
  onRefresh: () => void
}

const created: TriggerVars[] = []
const kill = vi.fn()

vi.mock('gsap', () => ({
  default: { registerPlugin: vi.fn() },
}))

vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {
    create: vi.fn((vars: TriggerVars) => {
      created.push(vars)
      return { kill }
    }),
  },
}))

import { createSkillsSceneHandoff } from './createSkillsSceneHandoff'
import { ABOUT_REVEAL_FRAME_EVENT } from '../../../shared/scene/portfolioScene'

describe('createSkillsSceneHandoff (layered reveal observer)', () => {
  let rafCbs: FrameRequestCallback[]
  let skillsTop: number

  const flushFrames = () => {
    const cbs = rafCbs
    rafCbs = []
    for (const cb of cbs) cb(0)
  }

  const mount = (onReveal = vi.fn()) => {
    const section = document.createElement('section')
    section.id = 'expertise'
    document.body.append(section)
    section.getBoundingClientRect = () => ({ top: skillsTop }) as DOMRect
    const handoff = createSkillsSceneHandoff({ section, onReveal })
    const trigger = created.find((vars) => vars.start === 'top bottom')!
    return { section, handoff, onReveal, trigger }
  }

  beforeEach(() => {
    rafCbs = []
    created.length = 0
    skillsTop = 2000
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((cb: FrameRequestCallback) => rafCbs.push(cb)),
    )
    vi.stubGlobal('cancelAnimationFrame', vi.fn())
    vi.stubGlobal('scrollTo', vi.fn())
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 900 })
  })

  afterEach(() => {
    document.body.innerHTML = ''
    delete document.documentElement.dataset.projectsScene
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('observes Skills from viewport entry with one ScrollTrigger and never writes scroll', () => {
    const { trigger, section } = mount()
    expect(created).toHaveLength(1)
    expect(trigger.trigger).toBe(section)
    expect(trigger.start).toBe('top bottom')

    for (const top of [2000, 700, 300, 0, -400, 300, 2000]) {
      skillsTop = top
      trigger.onUpdate()
      flushFrames()
    }
    expect(window.scrollTo).not.toHaveBeenCalled()
  })

  it('maps the rise to idle → revealing → settled → passed and back', () => {
    const { trigger, section, handoff } = mount()
    flushFrames()
    expect(section.dataset.skillsHandoff).toBe('idle')

    const expectPhase = (top: number, phase: string) => {
      skillsTop = top
      trigger.onUpdate()
      flushFrames()
      expect(handoff.getPhase()).toBe(phase)
      expect(section.dataset.skillsHandoff).toBe(phase)
    }

    expectPhase(650, 'revealing')
    expectPhase(0, 'settled')
    expectPhase(-200, 'passed')
    expectPhase(2, 'settled')
    expectPhase(450, 'revealing')
    expectPhase(950, 'idle')
  })

  it('passes once Experience fills most of the viewport', () => {
    const experience = document.createElement('section')
    experience.id = 'experience'
    let experienceTop = 900
    experience.getBoundingClientRect = () => ({ top: experienceTop }) as DOMRect
    document.body.append(experience)
    const { trigger, handoff } = mount()
    skillsTop = 0
    trigger.onUpdate()
    flushFrames()
    expect(handoff.getPhase()).toBe('settled')
    experienceTop = 200
    trigger.onUpdate()
    flushFrames()
    expect(handoff.getPhase()).toBe('passed')
  })

  it('never pins Skills — Skills → Experience is plain document flow', () => {
    const experience = document.createElement('section')
    experience.id = 'experience'
    document.body.append(experience)
    const { handoff } = mount()
    expect(created).toHaveLength(1)
    expect(created.some((vars) => 'pin' in vars)).toBe(false)
    handoff.dispose()
    expect(kill).toHaveBeenCalledTimes(1)
  })

  it('starts the entrance once, partway through the rise', () => {
    const { trigger, onReveal } = mount()
    flushFrames()
    expect(onReveal).not.toHaveBeenCalled()

    skillsTop = 700
    trigger.onUpdate()
    flushFrames()
    expect(onReveal).not.toHaveBeenCalled()

    skillsTop = 500
    trigger.onUpdate()
    flushFrames()
    skillsTop = 0
    trigger.onUpdate()
    flushFrames()
    skillsTop = 800
    trigger.onUpdate()
    flushFrames()
    skillsTop = 0
    trigger.onUpdate()
    flushFrames()
    expect(onReveal).toHaveBeenCalledTimes(1)
  })

  it('resolves deep links on mount (already settled → entrance plays)', () => {
    skillsTop = 0
    const { handoff, onReveal } = mount()
    flushFrames()
    expect(handoff.getPhase()).toBe('settled')
    expect(onReveal).toHaveBeenCalledTimes(1)
  })

  it('coalesces bursts of trigger callbacks into one frame', () => {
    const { trigger } = mount()
    flushFrames()
    trigger.onUpdate()
    trigger.onToggle()
    trigger.onRefresh()
    expect(rafCbs).toHaveLength(1)
  })

  it('re-reads Skills while the About reveal glides after scroll stops', () => {
    const { section } = mount()
    flushFrames()
    expect(section.dataset.skillsHandoff).toBe('idle')
    skillsTop = 4
    window.dispatchEvent(new Event(ABOUT_REVEAL_FRAME_EVENT))
    flushFrames()
    expect(section.dataset.skillsHandoff).toBe('settled')
  })

  it('kills its trigger, cancels pending frames and clears the phase on dispose', () => {
    const { handoff, section, onReveal } = mount()
    skillsTop = 0
    handoff.dispose()
    flushFrames()
    expect(kill).toHaveBeenCalledTimes(1)
    expect(cancelAnimationFrame).toHaveBeenCalled()
    expect(onReveal).not.toHaveBeenCalled()
    expect(section.dataset.skillsHandoff).toBeUndefined()
    handoff.dispose()
    expect(kill).toHaveBeenCalledTimes(1)
  })
})
