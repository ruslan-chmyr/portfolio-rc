// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const tweens: { vars: Record<string, unknown>; kill: ReturnType<typeof vi.fn> }[] = []

vi.mock('gsap', () => ({
  default: {
    to: vi.fn((target: { y: number }, vars: Record<string, unknown>) => {
      const tween = { vars, kill: vi.fn(), target }
      tweens.push(tween)
      return tween
    }),
  },
}))

import { endPortfolioNavSession } from '../../../app/portfolio/lib/portfolioNavSession'
import {
  PROJECTS_CONTINUE_EVENT,
  isProjectsSettled,
} from '../../../shared/scene/portfolioScene'
import {
  createProjectsScrollAssist,
  isSpaceOwnedByTarget,
} from './createProjectsScrollAssist'
import { projectsAssistAnchors, projectsNavLandingProgress } from './projectsScrollConfig'

const START = 1000
const END = 3000

function trigger(progress: number) {
  return { start: START, end: END, progress, isActive: true }
}

function finishTween() {
  const tween = tweens.at(-1)!
  const target = (tween as unknown as { target: { y: number } }).target
  target.y = tween.vars.y as number
  ;(tween.vars.onUpdate as () => void)()
  ;(tween.vars.onComplete as () => void)()
}

function wheel(deltaY: number) {
  const event = new WheelEvent('wheel', { deltaY, cancelable: true, bubbles: true })
  window.dispatchEvent(event)
  return event
}

describe('createProjectsScrollAssist', () => {
  let scrollY = 0
  let state = trigger(0)
  let rendered = 0
  const scrollTo = vi.fn((opts: ScrollToOptions) => {
    scrollY = opts.top ?? scrollY
  })

  const setScroll = (y: number) => {
    scrollY = y
    state = trigger((y - START) / (END - START))
    window.dispatchEvent(new Event('scroll'))
  }

  beforeEach(() => {
    tweens.length = 0
    scrollY = START
    state = trigger(0)
    rendered = 0
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY })
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo
    endPortfolioNavSession()
  })

  afterEach(() => {
    document.documentElement.removeAttribute('data-projects-settled')
    vi.clearAllMocks()
  })

  const create = () =>
    createProjectsScrollAssist({
      getTrigger: () => state as never,
      getRenderedProgress: () => rendered,
    })

  it('completes the entrance once the user moves past the threshold', () => {
    const assist = create()
    setScroll(START + 40) // below threshold
    expect(tweens).toHaveLength(0)
    setScroll(START + 200)
    expect(tweens).toHaveLength(1)
    expect(tweens[0]!.vars.y).toBeCloseTo(START + (END - START) * projectsNavLandingProgress())
    assist.dispose()
  })

  it('absorbs same-direction wheel during the assist and stops on opposing input', () => {
    const assist = create()
    setScroll(START + 200)
    const same = wheel(30)
    expect(same.defaultPrevented).toBe(true)
    const opposing = wheel(-30)
    expect(opposing.defaultPrevented).toBe(false)
    expect(tweens[0]!.kill).toHaveBeenCalled()
    assist.dispose()
  })

  it('absorbs residual momentum after a settled landing until the gesture ends', () => {
    vi.useFakeTimers()
    const assist = create()
    setScroll(START + 200)
    finishTween()
    // Momentum tail: rapid same-direction events.
    vi.advanceTimersByTime(16)
    expect(wheel(12).defaultPrevented).toBe(true)
    vi.advanceTimersByTime(16)
    expect(wheel(6).defaultPrevented).toBe(true)
    // A long frame mid-tail: the decaying delta is still momentum.
    vi.advanceTimersByTime(300)
    expect(wheel(4).defaultPrevented).toBe(true)
    // New gesture after a pause (delta no longer decaying) scrolls natively.
    vi.advanceTimersByTime(400)
    expect(wheel(40).defaultPrevented).toBe(false)
    assist.dispose()
    vi.useRealTimers()
  })

  it('stops absorbing momentum after the hard cap', () => {
    vi.useFakeTimers()
    const assist = create()
    setScroll(START + 200)
    finishTween()
    for (let t = 0; t < 2100; t += 16) {
      vi.advanceTimersByTime(16)
      wheel(1)
    }
    vi.advanceTimersByTime(16)
    expect(wheel(1).defaultPrevented).toBe(false)
    assist.dispose()
    vi.useRealTimers()
  })

  it('publishes settled only when scroll and the rendered panel are at rest', () => {
    const assist = create()
    const { ready, exitStart } = projectsAssistAnchors()
    state = trigger((ready + exitStart) / 2)
    rendered = 0.2
    assist.sync()
    expect(isProjectsSettled()).toBe(false)
    rendered = state.progress
    assist.sync()
    expect(isProjectsSettled()).toBe(true)
    assist.dispose()
    expect(isProjectsSettled()).toBe(false)
  })

  it('Space (outside interactive targets) and the hint complete the exit into Contact', () => {
    const assist = create()
    const { ready, exitStart } = projectsAssistAnchors()
    scrollY = START + (END - START) * ((ready + exitStart) / 2)
    state = trigger((ready + exitStart) / 2)
    rendered = state.progress
    assist.sync()

    const key = new KeyboardEvent('keydown', { key: ' ', cancelable: true, bubbles: true })
    document.body.dispatchEvent(key)
    expect(key.defaultPrevented).toBe(true)
    expect(tweens.at(-1)!.vars.y).toBe(END)

    tweens.length = 0
    window.dispatchEvent(new Event(PROJECTS_CONTINUE_EVENT))
    expect(tweens.at(-1)!.vars.y).toBe(END)
    assist.dispose()
  })

  it('stands still while the book is fullscreen / expanded (no Space exit, no assist)', () => {
    const assist = create()
    const { ready, exitStart } = projectsAssistAnchors()
    scrollY = START + (END - START) * ((ready + exitStart) / 2)
    state = trigger((ready + exitStart) / 2)
    rendered = state.progress
    assist.sync()
    document.documentElement.setAttribute('data-projects-book-expanded', 'native')
    try {
      const key = new KeyboardEvent('keydown', { key: ' ', cancelable: true, bubbles: true })
      document.body.dispatchEvent(key)
      window.dispatchEvent(new Event(PROJECTS_CONTINUE_EVENT))
      setScroll(START + (END - START) * 0.05)
      expect(tweens).toHaveLength(0)
    } finally {
      document.documentElement.removeAttribute('data-projects-book-expanded')
      assist.dispose()
    }
  })

  it('never takes Space from focused controls or the book', () => {
    document.body.innerHTML =
      '<input id="i" /><button id="b"></button><div class="project-book-scene"><span id="s"></span></div><p id="p"></p>'
    expect(isSpaceOwnedByTarget(document.getElementById('i'))).toBe(true)
    expect(isSpaceOwnedByTarget(document.getElementById('b'))).toBe(true)
    expect(isSpaceOwnedByTarget(document.getElementById('s'))).toBe(true)
    expect(isSpaceOwnedByTarget(document.getElementById('p'))).toBe(false)
    expect(isSpaceOwnedByTarget(document.body)).toBe(false)
    document.body.innerHTML = ''
  })
})
