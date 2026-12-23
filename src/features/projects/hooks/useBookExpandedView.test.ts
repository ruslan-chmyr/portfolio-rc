// @vitest-environment jsdom
import { act, createElement, StrictMode, useRef } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('gsap/ScrollTrigger', () => ({ ScrollTrigger: { refresh: vi.fn(), config: vi.fn() } }))

import { BOOK_EXPANDED_ATTRIBUTE } from '../lib/bookFullscreen'
import { useBookExpandedView, wouldScrollPageBehind, type BookExpandedView } from './useBookExpandedView'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

type Support = { fullscreen: 'ok' | 'refuse' | 'none'; popover: boolean }

let fullscreenElement: Element | null = null
let scrollY = 0
const scrollTo = vi.fn((opts: ScrollToOptions) => {
  scrollY = opts.top ?? scrollY
})

function prepare(el: HTMLElement, support: Support) {
  if (support.fullscreen === 'none') {
    Object.defineProperty(el, 'requestFullscreen', { configurable: true, value: undefined })
  } else {
    el.requestFullscreen = vi.fn(async () => {
      if (support.fullscreen === 'refuse') throw new TypeError('Permissions check failed')
      fullscreenElement = el
      document.dispatchEvent(new Event('fullscreenchange'))
    })
  }
  if (support.popover) {
    let open = false
    el.showPopover = vi.fn(() => {
      open = true
    })
    el.hidePopover = vi.fn(() => {
      open = false
    })
    const matches = el.matches.bind(el)
    el.matches = (selector: string) => (selector === ':popover-open' ? open : matches(selector))
  } else {
    Object.defineProperty(el, 'showPopover', { configurable: true, value: undefined })
  }
}

describe('useBookExpandedView', () => {
  let host: HTMLDivElement
  let root: Root
  let view: BookExpandedView
  let support: Support

  function Probe() {
    const ref = useRef<HTMLDivElement>(null)
    view = useBookExpandedView(ref)
    return createElement('div', {
      ref: (el: HTMLDivElement | null) => {
        ref.current = el
        if (el && !el.dataset.prepared) {
          el.dataset.prepared = 'true'
          prepare(el, support)
        }
      },
      className: 'scene',
    })
  }

  const mount = async (next: Support) => {
    support = next
    await act(async () => root.render(createElement(StrictMode, null, createElement(Probe))))
  }
  const scene = () => host.querySelector<HTMLDivElement>('.scene')!
  const toggle = async () => {
    await act(async () => {
      view.toggle()
      await Promise.resolve()
    })
  }
  const flushFrames = async () => {
    // Restoration waits for the layout to be live, then two frames.
    for (let i = 0; i < 4; i += 1) {
      await act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0))
      })
    }
  }

  beforeEach(() => {
    fullscreenElement = null
    scrollY = 7564
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => fullscreenElement })
    Object.defineProperty(document, 'fullscreenEnabled', { configurable: true, value: true })
    document.exitFullscreen = vi.fn(async () => {
      fullscreenElement = null
      document.dispatchEvent(new Event('fullscreenchange'))
    })
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY })
    window.scrollTo = scrollTo as unknown as typeof window.scrollTo
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => setTimeout(() => cb(0), 0))
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })

  afterEach(() => {
    act(() => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
    scrollTo.mockClear()
  })

  it('enters and leaves native fullscreen, flagging the page meanwhile', async () => {
    await mount({ fullscreen: 'ok', popover: true })
    await toggle()
    expect(view.mode).toBe('native')
    expect(fullscreenElement).toBe(scene())
    expect(document.documentElement.getAttribute(BOOK_EXPANDED_ATTRIBUTE)).toBe('native')
    await toggle()
    expect(view.mode).toBeNull()
    expect(document.documentElement.hasAttribute(BOOK_EXPANDED_ATTRIBUTE)).toBe(false)
  })

  it('follows a browser-initiated exit (Escape / system UI) and restores the scroll position', async () => {
    await mount({ fullscreen: 'ok', popover: true })
    await toggle()
    scrollY = 7998 // something moved the page behind
    await act(async () => {
      fullscreenElement = null
      document.dispatchEvent(new Event('fullscreenchange'))
    })
    await flushFrames()
    expect(view.mode).toBeNull()
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ top: 7564 }))
  })

  it('does not touch the scroll position when nothing moved it', async () => {
    await mount({ fullscreen: 'ok', popover: true })
    await toggle()
    await toggle()
    await flushFrames()
    expect(scrollTo).not.toHaveBeenCalled()
  })

  it('falls back to the top-layer expanded view when fullscreen is refused; Escape closes it only', async () => {
    await mount({ fullscreen: 'refuse', popover: true })
    await toggle()
    expect(view.mode).toBe('layer')
    expect(scene().getAttribute('popover')).toBe('manual')
    const bookEscape = vi.fn()
    window.addEventListener('keydown', bookEscape)
    const esc = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    await act(async () => {
      document.body.dispatchEvent(esc)
    })
    window.removeEventListener('keydown', bookEscape)
    expect(view.mode).toBeNull()
    expect(esc.defaultPrevented).toBe(true)
    expect(bookEscape).not.toHaveBeenCalled() // the book does not also close
    expect(scene().hasAttribute('popover')).toBe(false)
  })

  it('uses the CSS overlay where neither API exists (iPhone Safari, old browsers)', async () => {
    await mount({ fullscreen: 'none', popover: false })
    await toggle()
    expect(view.mode).toBe('inline')
    await toggle()
    expect(view.mode).toBeNull()
  })

  it('keeps page scroll keys and wheel from reaching the page behind', async () => {
    await mount({ fullscreen: 'refuse', popover: true })
    await toggle()
    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
    const pageDown = new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true })
    const outsideWheel = new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true })
    await act(async () => {
      document.body.dispatchEvent(space)
      document.body.dispatchEvent(pageDown)
      document.body.dispatchEvent(outsideWheel)
    })
    expect(space.defaultPrevented).toBe(true)
    expect(pageDown.defaultPrevented).toBe(true)
    expect(outsideWheel.defaultPrevented).toBe(true)
  })

  it('leaves fullscreen cleanly when unmounted while expanded', async () => {
    await mount({ fullscreen: 'ok', popover: true })
    await toggle()
    act(() => root.unmount())
    expect(document.exitFullscreen).toHaveBeenCalled()
    expect(document.documentElement.hasAttribute(BOOK_EXPANDED_ATTRIBUTE)).toBe(false)
    root = createRoot(host)
  })

  it('lets a scene that scrolls itself keep its own wheel', () => {
    const scroller = document.createElement('div')
    const child = document.createElement('p')
    scroller.append(child)
    document.body.append(scroller)
    Object.defineProperty(scroller, 'scrollHeight', { value: 2000 })
    Object.defineProperty(scroller, 'clientHeight', { value: 800 })
    expect(wouldScrollPageBehind(child, scroller)).toBe(false)
    expect(wouldScrollPageBehind(document.body, scroller)).toBe(true)
    scroller.remove()
  })
})
