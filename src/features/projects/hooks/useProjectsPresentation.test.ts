/** @vitest-environment jsdom */
import { act, createElement, useMemo, useRef } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { installFakeMatchMedia } from './projectsTestMedia'
import { useProjectsPresentation, type ProjectsPresentation } from './useProjectsPresentation'

const staticLayout = vi.hoisted(() => vi.fn(() => vi.fn()))
const scrollController = vi.hoisted(() =>
  vi.fn(() => ({ dispose: vi.fn() })),
)
vi.mock('../lib/applyProjectsStaticLayout', () => ({
  applyProjectsStaticLayout: staticLayout,
}))
vi.mock('../lib/createProjectsScrollController', () => ({
  createProjectsScrollController: scrollController,
}))

const { useProjectsScrollTransition } = await import('./useProjectsScrollTransition')

let root: Root | undefined

function render(probe: () => null) {
  act(() => {
    root = createRoot(document.createElement('div'))
    root.render(createElement(probe))
  })
}

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  staticLayout.mockClear()
  scrollController.mockClear()
})

afterEach(() => {
  act(() => root?.unmount())
  root = undefined
})

describe('useProjectsPresentation', () => {
  const renderPresentation = () => {
    const seen: ProjectsPresentation[] = []
    render(() => {
      seen.push(useProjectsPresentation())
      return null
    })
    return () => seen.at(-1)!
  }

  it('reads the current viewport and motion preference', () => {
    installFakeMatchMedia({ width: 1440 })
    const current = renderPresentation()
    expect(current()).toEqual({ mode: 'scroll', bookFallback: false, reducedMotion: false })
  })

  it('follows resizes across the static and fallback breakpoints', () => {
    const media = installFakeMatchMedia({ width: 1440 })
    const current = renderPresentation()

    act(() => media.setWidth(820)) // static layout, 3D book still allowed
    expect(current()).toMatchObject({ mode: 'static', bookFallback: false })

    act(() => media.setWidth(390)) // phone: flat fallback
    expect(current()).toMatchObject({ mode: 'static', bookFallback: true })

    act(() => media.setWidth(1440)) // back to desktop
    expect(current()).toMatchObject({ mode: 'scroll', bookFallback: false })
  })

  it('switches to the static layout when reduced motion is turned on', () => {
    const media = installFakeMatchMedia({ width: 1440 })
    const current = renderPresentation()
    act(() => media.setReducedMotion(true))
    expect(current()).toMatchObject({ mode: 'static', reducedMotion: true })
    act(() => media.setReducedMotion(false))
    expect(current()).toMatchObject({ mode: 'scroll', reducedMotion: false })
  })

  it('removes its media listeners on unmount', () => {
    const media = installFakeMatchMedia({ width: 1440 })
    renderPresentation()
    expect(media.listenerCount()).toBeGreaterThan(0)
    act(() => root?.unmount())
    root = undefined
    expect(media.listenerCount()).toBe(0)
  })
})

describe('useProjectsScrollTransition', () => {
  const renderTransition = () => {
    render(() => {
      const sectionRef = useRef<HTMLElement>(document.createElement('section'))
      const pinRef = useRef<HTMLElement>(document.createElement('div'))
      const panelRef = useRef<HTMLElement>(document.createElement('div'))
      const targets = useMemo(() => ({ sectionRef, pinRef, panelRef }), [])
      useProjectsScrollTransition(targets, useProjectsPresentation().mode)
      return null
    })
  }

  it('applies the mode from the shared presentation source and swaps it on change', () => {
    const media = installFakeMatchMedia({ width: 1440 })
    renderTransition()
    expect(scrollController).toHaveBeenCalledTimes(1)
    expect(staticLayout).not.toHaveBeenCalled()

    act(() => media.setWidth(390))
    const controller = scrollController.mock.results[0]!.value as { dispose: () => void }
    expect(controller.dispose).toHaveBeenCalledTimes(1)
    expect(staticLayout).toHaveBeenCalledTimes(1)

    act(() => media.setWidth(1440))
    const clearStatic = staticLayout.mock.results[0]!.value as () => void
    expect(clearStatic).toHaveBeenCalledTimes(1)
    expect(scrollController).toHaveBeenCalledTimes(2)
  })

  it('does not rebuild the scroll controller for resizes within the same mode', () => {
    const media = installFakeMatchMedia({ width: 1440 })
    renderTransition()
    act(() => media.setWidth(1200))
    act(() => media.setWidth(1920))
    expect(scrollController).toHaveBeenCalledTimes(1)
  })
})
