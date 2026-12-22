// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { refresh, config } = vi.hoisted(() => ({ refresh: vi.fn(), config: vi.fn() }))

vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: { refresh, config } }))

import {
  freezePageLayout,
  isDocumentFullscreen,
  isPageLayoutFrozen,
  runWhenLayoutLive,
  scheduleScrollTriggerRefresh,
} from './portfolioScene'

let fullscreenElement: Element | null = null

function setFullscreen(el: Element | null) {
  fullscreenElement = el
  document.dispatchEvent(new Event('fullscreenchange'))
}

describe('page layout freeze (fullscreen / expanded Projects book)', () => {
  beforeEach(() => {
    fullscreenElement = null
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreenElement })
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      cb(0)
      return 1
    })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    refresh.mockClear()
    config.mockClear()
  })

  it('detects native fullscreen, including the WebKit prefix', () => {
    expect(isDocumentFullscreen()).toBe(false)
    fullscreenElement = document.body
    expect(isDocumentFullscreen()).toBe(true)
    fullscreenElement = null
    const doc = { fullscreenElement: null, webkitFullscreenElement: document.body } as unknown as Document
    expect(isDocumentFullscreen(doc)).toBe(true)
  })

  it('defers app refreshes while fullscreen and runs them once after exit', () => {
    const el = document.createElement('div')
    setFullscreen(el)
    const state = { raf: 0, pending: false }
    scheduleScrollTriggerRefresh(state)
    scheduleScrollTriggerRefresh(state)
    expect(refresh).not.toHaveBeenCalled()
    setFullscreen(null)
    expect(refresh).toHaveBeenCalledTimes(1)
    expect(state.pending).toBe(false)
  })

  it('runWhenLayoutLive runs immediately when live and deduplicates deferred tasks', () => {
    const task = vi.fn()
    runWhenLayoutLive(task)
    expect(task).toHaveBeenCalledTimes(1)
    setFullscreen(document.body)
    runWhenLayoutLive(task)
    runWhenLayoutLive(task)
    expect(task).toHaveBeenCalledTimes(1)
    setFullscreen(null)
    expect(task).toHaveBeenCalledTimes(2)
  })

  it('an expanded view freezes layout and pauses ScrollTrigger auto-refresh until released', () => {
    const release = freezePageLayout()
    expect(isPageLayoutFrozen()).toBe(true)
    expect(config).toHaveBeenLastCalledWith({ autoRefreshEvents: 'DOMContentLoaded,load' })
    const state = { raf: 0, pending: false }
    scheduleScrollTriggerRefresh(state)
    expect(refresh).not.toHaveBeenCalled()
    release()
    release() // idempotent
    expect(isPageLayoutFrozen()).toBe(false)
    expect(config).toHaveBeenLastCalledWith({ autoRefreshEvents: 'visibilitychange,DOMContentLoaded,load,resize' })
    expect(refresh).toHaveBeenCalledTimes(1)
  })

  it('refreshes after release when the window changed while frozen', () => {
    const release = freezePageLayout()
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: window.innerHeight + 100 })
    release()
    expect(refresh).toHaveBeenCalledTimes(1)
  })
})
