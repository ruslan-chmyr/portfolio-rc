/** @vitest-environment jsdom */
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installFakeMatchMedia } from '../hooks/projectsTestMedia'

// The scroll wipe (GSAP) and the lazy 3D chunk are outside this test.
vi.mock('../hooks/useProjectsScrollTransition', () => ({
  useProjectsScrollTransition: vi.fn(),
}))
vi.mock('../hooks/useProjectsBookModule', () => ({
  useProjectsBookModule: () => ({ status: 'idle', Component: null }),
}))
vi.mock('../../skills/lib/webglSupport', () => ({
  canUseWebGL: () => true,
  prefersReducedMotion: () => false,
}))

const { ProjectsSection } = await import('./ProjectsSection')

/** Every live observer (the section and the book preload trigger both observe). */
let observers: Array<(isIntersecting: boolean) => void> = []
const intersect = (isIntersecting: boolean) => {
  for (const fire of [...observers]) fire(isIntersecting)
}
let root: Root | undefined
let host: HTMLDivElement

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  observers = []
  class FakeIO {
    constructor(private cb: IntersectionObserverCallback) {
      observers.push((isIntersecting) =>
        this.cb(
          [{ isIntersecting } as IntersectionObserverEntry],
          this as unknown as IntersectionObserver,
        ),
      )
    }
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return []
    }
  }
  vi.stubGlobal('IntersectionObserver', FakeIO)
  delete document.documentElement.dataset.projectsNav
  document.documentElement.removeAttribute('data-projects-stage')
  host = document.createElement('div')
  document.body.append(host)
})

afterEach(() => {
  act(() => root?.unmount())
  root = undefined
  host.remove()
  vi.unstubAllGlobals()
})

const renderSection = () =>
  act(() => {
    root = createRoot(host)
    root.render(createElement(ProjectsSection))
  })
const section = () => host.querySelector<HTMLElement>('#projects')!
const fallback = () => host.querySelector('.project-book-fallback')

describe('ProjectsSection presentation', () => {
  it('shows the mobile fallback once the section is near, without nav ownership', () => {
    installFakeMatchMedia({ width: 390 })
    renderSection()
    expect(fallback()).toBeNull()
    act(() => intersect(true))
    // Regression: the static layout never establishes nav ownership, so the
    // panel used to stay empty here.
    expect(fallback()).not.toBeNull()
    expect(section().dataset.projectsBook).toBe('fallback')
  })

  it('keeps desktop content gated on the entrance flight staging the book', async () => {
    installFakeMatchMedia({ width: 1440 })
    renderSection()
    act(() => intersect(true))
    expect(section().dataset.projectsBook).toBe('idle')
    // Nav ownership alone (full arrival) is not the mount signal any more.
    await act(async () => {
      document.documentElement.dataset.projectsNav = 'owned'
    })
    expect(section().dataset.projectsBook).toBe('idle')
    // The entrance flight stages the book mid-flight (MutationObserver, microtask).
    await act(async () => {
      document.documentElement.setAttribute('data-projects-stage', 'book')
    })
    expect(section().dataset.projectsBook).not.toBe('idle')
  })

  it('reveals content when reduced motion switches the desktop to the static layout', () => {
    const media = installFakeMatchMedia({ width: 1440 })
    renderSection()
    expect(section().dataset.projectsBook).toBe('idle')
    act(() => media.setReducedMotion(true))
    act(() => intersect(true))
    expect(section().dataset.projectsBook).not.toBe('idle')
  })

  it('switches to the fallback when the viewport shrinks to a phone', () => {
    const media = installFakeMatchMedia({ width: 820 })
    renderSection()
    act(() => intersect(true))
    expect(fallback()).toBeNull() // 3D book path (its chunk is still loading)
    expect(section().dataset.projectsBook).toBe('loading')
    act(() => media.setWidth(390))
    expect(fallback()).not.toBeNull()
    expect(section().dataset.projectsBook).toBe('fallback')
  })
})
