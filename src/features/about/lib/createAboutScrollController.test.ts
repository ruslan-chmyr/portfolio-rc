// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

function instantTween(target: { progress: number }, vars: { progress: number; onUpdate?: () => void }) {
  target.progress = vars.progress
  vars.onUpdate?.()
  return { kill: () => {} }
}

vi.mock('gsap', () => {
  const set = vi.fn()
  const timeline = vi.fn(() => {
    const tl = {
      to: vi.fn().mockReturnThis(),
      progress: vi.fn().mockReturnValue(0),
      invalidate: vi.fn().mockReturnThis(),
      scrollTrigger: { progress: 0, end: 5000, update: vi.fn() },
    }
    return tl
  })
  const context = vi.fn((_fn: () => void, _scope?: Element) => {
    _fn()
    return { revert: vi.fn() }
  })
  return {
    default: {
      registerPlugin: vi.fn(),
      set,
      getProperty: vi.fn(() => 1),
      // Instant by default (offset math tests); smoothing tests defer it.
      to: vi.fn(instantTween),
      context,
      timeline,
    },
  }
})

vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {
    refresh: vi.fn(),
    create: vi.fn(() => ({ progress: 0 })),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  },
}))

vi.mock('./buildAboutScrollTimeline', () => ({
  buildAboutScrollTimeline: vi.fn(),
  setAboutScrollInitialStates: vi.fn(),
}))

vi.mock('./syncTypeClusterLayout', () => ({
  syncTypeClusterLayout: vi.fn(),
}))

import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { aboutPinDistances, aboutRevealSkillsOffset } from './aboutScrollConfig'
import {
  ABOUT_REVEAL_PROGRESS_VAR,
  createAboutScrollController,
} from './createAboutScrollController'
import { ABOUT_REVEAL_FRAME_EVENT } from '../../../shared/scene/portfolioScene'

type TriggerVars = {
  end?: string | (() => string)
  start?: number | (() => number)
  onUpdate?: (self: { progress: number }) => void
}

type GlideVars = { progress: number; duration: number; onUpdate: () => void }

function setViewportHeight(height: number) {
  Object.defineProperty(window, 'innerHeight', {
    configurable: true,
    writable: true,
    value: height,
  })
}

function mountSceneStack(section: HTMLElement) {
  const stack = document.createElement('div')
  stack.className = 'portfolio-scene-stack'
  section.after(stack)
  return stack
}

/** Run every registered ScrollTrigger listener of `type`, like a real refresh. */
function emitScrollTrigger(type: 'refreshInit' | 'refresh') {
  for (const [name, cb] of vi.mocked(ScrollTrigger.addEventListener).mock.calls) {
    if (name === type) (cb as () => void)()
  }
}

function mountAboutDom() {
  const section = document.createElement('section')
  section.className = 'about-section'
  section.innerHTML = `
    <div class="about-section__pin">
      <div class="about-hero-type__stage"></div>
      <div class="about-hero-type__word" data-word="senior"></div>
      <div class="about-hero-type__word" data-word="frontend"></div>
      <div class="about-hero-type__word" data-word="engineer"></div>
      <article class="about-content"><div class="about-content__reveal"></div></article>
      <div class="about-section__index-column"></div>
      <div class="about-tech-ambient__reveal"></div>
    </div>
  `
  document.body.append(section)
  const pin = section.querySelector<HTMLElement>('.about-section__pin')!
  const stage = section.querySelector<HTMLDivElement>('.about-hero-type__stage')!
  const [senior, frontend, engineer] = section.querySelectorAll<HTMLElement>(
    '.about-hero-type__word',
  )
  const content = section.querySelector<HTMLElement>('.about-content')!
  return { section, pin, stage, senior, frontend, engineer, content }
}

describe('createAboutScrollController dispose', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({
        matches: false,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    )
  })

  afterEach(() => {
    document.body.innerHTML = ''
    vi.unstubAllGlobals()
    vi.clearAllMocks()
  })

  it('cancels a pending relayout frame and ignores late callbacks after dispose', () => {
    const rafIds: number[] = []
    let rafCb: FrameRequestCallback | null = null
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((cb: FrameRequestCallback) => {
        rafCb = cb
        const id = rafIds.length + 1
        rafIds.push(id)
        return id
      }),
    )
    const cancelSpy = vi.fn()
    vi.stubGlobal('cancelAnimationFrame', cancelSpy)

    const els = mountAboutDom()
    const controller = createAboutScrollController(els)

    window.dispatchEvent(new CustomEvent('portfolio-scroll-handoff'))
    expect(rafIds.length).toBe(1)

    controller.dispose()
    expect(cancelSpy).toHaveBeenCalledWith(1)

    // Late frame must not throw or re-enter layout work.
    expect(() => rafCb?.(0)).not.toThrow()
  })

  it('is safe to dispose more than once', () => {
    const els = mountAboutDom()
    const controller = createAboutScrollController(els)
    expect(() => {
      controller.dispose()
      controller.dispose()
    }).not.toThrow()
  })

  it('re-measures pin, reveal and offset from the live viewport on refresh (same breakpoint)', () => {
    setViewportHeight(900)
    const els = mountAboutDom()
    const stack = mountSceneStack(els.section)
    const controller = createAboutScrollController(els)

    const timelineVars = vi.mocked(gsap.timeline).mock.calls[0][0] as {
      scrollTrigger: TriggerVars
    }
    const pinEnd = timelineVars.scrollTrigger.end as () => string
    const revealVars = vi.mocked(ScrollTrigger.create).mock.calls[0][0] as TriggerVars
    const revealStart = revealVars.start as () => number

    const before = aboutPinDistances(900)
    expect(pinEnd()).toBe(`+=${before.total}`)
    expect(revealStart()).toBe(5000 - before.reveal)

    // Desktop resize (still above the mobile breakpoint) → ScrollTrigger refresh.
    setViewportHeight(1100)
    emitScrollTrigger('refreshInit')
    emitScrollTrigger('refresh')

    const after = aboutPinDistances(1100)
    expect(after.total).not.toBe(before.total)
    expect(pinEnd()).toBe(`+=${after.total}`)
    expect(revealStart()).toBe(5000 - after.reveal)

    vi.mocked(gsap.set).mockClear()
    revealVars.onUpdate?.({ progress: 0 })
    expect(gsap.set).toHaveBeenCalledWith(stack, {
      y: aboutRevealSkillsOffset(1100, after.reveal),
    })
    // Full rise still spans exactly one live viewport.
    expect(after.reveal + aboutRevealSkillsOffset(1100, after.reveal)).toBe(1100)

    controller.dispose()
  })

  it('restores flow classes and the stack transform before the final refresh', () => {
    const els = mountAboutDom()
    const stack = mountSceneStack(els.section)
    const controller = createAboutScrollController(els)
    expect(els.section.classList.contains('about-section--reveal-pin')).toBe(true)

    const seen: { revealPin: boolean; stackCleared: boolean }[] = []
    vi.mocked(ScrollTrigger.refresh).mockImplementation(() => {
      seen.push({
        revealPin: els.section.classList.contains('about-section--reveal-pin'),
        stackCleared: vi
          .mocked(gsap.set)
          .mock.calls.some(
            ([target, vars]) =>
              target === stack &&
              (vars as { clearProps?: string }).clearProps === 'transform',
          ),
      })
    })

    controller.dispose()

    expect(seen).toEqual([{ revealPin: false, stackCleared: true }])
    expect(els.section.classList.contains('about-section--type-ready')).toBe(false)
  })

  it('publishes reveal progress for the Skills leading edge and clears it once covered', () => {
    const els = mountAboutDom()
    const stack = mountSceneStack(els.section)
    const controller = createAboutScrollController(els)
    const revealVars = vi.mocked(ScrollTrigger.create).mock.calls[0][0] as TriggerVars
    const read = () => stack.style.getPropertyValue(ABOUT_REVEAL_PROGRESS_VAR)

    revealVars.onUpdate?.({ progress: 0.25 })
    expect(read()).toBe('0.2500')

    // Covered: no variable (CSS falls back to 1 — no edge, full studio light).
    revealVars.onUpdate?.({ progress: 1 })
    expect(read()).toBe('')

    // Reverse back into the reveal, then dispose mid-reveal.
    revealVars.onUpdate?.({ progress: 0.6 })
    expect(read()).toBe('0.6000')
    controller.dispose()
    expect(read()).toBe('')
  })

  describe('About → Skills reveal smoothing (visual only)', () => {
    beforeEach(() => {
      vi.mocked(gsap.to).mockImplementation((() => ({ kill: vi.fn() })) as never)
    })
    afterEach(() => {
      vi.mocked(gsap.to).mockImplementation(instantTween as never)
    })

    const setup = () => {
      const els = mountAboutDom()
      const stack = mountSceneStack(els.section)
      const controller = createAboutScrollController(els)
      const reveal = vi.mocked(ScrollTrigger.create).mock.calls[0][0] as TriggerVars
      const read = () => stack.style.getPropertyValue(ABOUT_REVEAL_PROGRESS_VAR)
      return { controller, reveal, read }
    }
    const lastGlide = () => {
      const call = vi.mocked(gsap.to).mock.calls.at(-1)!
      return {
        target: call[0] as { progress: number },
        vars: call[1] as unknown as GlideVars,
        tween: vi.mocked(gsap.to).mock.results.at(-1)!.value as { kill: ReturnType<typeof vi.fn> },
      }
    }

    it('glides wheel-sized steps inside the reveal and announces each frame', () => {
      const { controller, reveal, read } = setup()
      reveal.onUpdate?.({ progress: 0.18 })

      // The step glides from the rendered position (0) instead of jumping.
      expect(read()).toBe('0.0000')
      const { target, vars } = lastGlide()
      expect(target.progress).toBe(0)
      expect(vars.progress).toBe(0.18)
      expect(vars.duration).toBeGreaterThanOrEqual(0.15)
      expect(vars.duration).toBeLessThanOrEqual(0.2)

      const frames = vi.fn()
      window.addEventListener(ABOUT_REVEAL_FRAME_EVENT, frames)
      target.progress = 0.1
      vars.onUpdate()
      expect(read()).toBe('0.1000')
      expect(frames).toHaveBeenCalledTimes(1)
      window.removeEventListener(ABOUT_REVEAL_FRAME_EVENT, frames)
      controller.dispose()
    })

    it('glides across the reveal end, landing transform-free once scroll is well past it', () => {
      const trigger = { progress: 0.8, start: 4000, end: 4500, scroll: vi.fn(() => 4520) }
      vi.mocked(ScrollTrigger.create).mockReturnValueOnce(trigger as never)
      setViewportHeight(900)
      const { controller, reveal, read } = setup()
      expect(read()).toBe('0.8000')

      // The notch crossing the end glides (no hard step) …
      reveal.onUpdate?.({ progress: 1 })
      const { target, vars } = lastGlide()
      target.progress = 0.9
      vars.onUpdate()
      expect(read()).toBe('0.9000')

      // … but a fling far past the reveal lands at once, clearing the transform.
      trigger.scroll.mockReturnValue(4500 + 900 * 0.3)
      vars.onUpdate()
      expect(read()).toBe('')
      expect(gsap.set).toHaveBeenCalledWith(expect.anything(), { clearProps: 'transform' })
      controller.dispose()
    })

    it('applies large jumps and reduced motion immediately', () => {
      const { controller, reveal, read } = setup()
      vi.mocked(gsap.to).mockClear()
      reveal.onUpdate?.({ progress: 0.9 })
      expect(gsap.to).not.toHaveBeenCalled()
      expect(read()).toBe('0.9000')
      controller.dispose()

      document.body.innerHTML = ''
      vi.mocked(ScrollTrigger.create).mockClear()
      vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
      const reduced = setup()
      reduced.reveal.onUpdate?.({ progress: 0.1 })
      reduced.reveal.onUpdate?.({ progress: 0.25 })
      expect(gsap.to).not.toHaveBeenCalled()
      expect(reduced.read()).toBe('0.2500')
      reduced.controller.dispose()
    })

    it('stops gliding for ScrollTrigger refresh and on dispose', () => {
      const { controller, reveal } = setup()
      reveal.onUpdate?.({ progress: 0.3 })
      const first = lastGlide()
      emitScrollTrigger('refreshInit')
      expect(first.tween.kill).toHaveBeenCalled()
      // A late frame from the killed glide never writes during refresh.
      vi.mocked(gsap.set).mockClear()
      first.vars.onUpdate()
      expect(gsap.set).not.toHaveBeenCalled()
      emitScrollTrigger('refresh')

      reveal.onUpdate?.({ progress: 0.45 })
      const second = lastGlide()
      controller.dispose()
      expect(second.tween.kill).toHaveBeenCalled()
    })
  })
})
