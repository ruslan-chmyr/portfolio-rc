// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  canRequestElementFullscreen,
  getFullscreenElement,
  hideExpandedLayer,
  requestElementFullscreen,
  showExpandedLayer,
} from './bookFullscreen'

function fakeDoc(overrides: Record<string, unknown>): Document {
  return {
    fullscreenElement: null,
    fullscreenEnabled: true,
    addEventListener: () => {},
    removeEventListener: () => {},
    ...overrides,
  } as unknown as Document
}

describe('book fullscreen helpers', () => {
  afterEach(() => vi.restoreAllMocks())

  it('reads the standard and WebKit-prefixed fullscreen element', () => {
    const el = document.createElement('div')
    expect(getFullscreenElement(fakeDoc({ fullscreenElement: el }))).toBe(el)
    expect(getFullscreenElement(fakeDoc({ fullscreenElement: undefined, webkitFullscreenElement: el }))).toBe(el)
    expect(getFullscreenElement(fakeDoc({}))).toBeNull()
  })

  it('needs both document support and an element method', () => {
    const el = document.createElement('div') as HTMLElement & { webkitRequestFullscreen?: () => void }
    expect(canRequestElementFullscreen(el, fakeDoc({ fullscreenEnabled: false }))).toBe(false)
    el.requestFullscreen = vi.fn()
    expect(canRequestElementFullscreen(el, fakeDoc({}))).toBe(true)
    const prefixed = document.createElement('div') as HTMLElement & { webkitRequestFullscreen?: () => void }
    Object.defineProperty(prefixed, 'requestFullscreen', { value: undefined })
    prefixed.webkitRequestFullscreen = vi.fn()
    expect(canRequestElementFullscreen(prefixed, fakeDoc({ fullscreenEnabled: undefined, webkitFullscreenEnabled: true }))).toBe(true)
  })

  it('resolves true on success and false when refused or unsupported', async () => {
    const el = document.createElement('div')
    const state: { fs: Element | null } = { fs: null }
    const doc = fakeDoc({})
    Object.defineProperty(doc, 'fullscreenElement', { get: () => state.fs })
    el.requestFullscreen = vi.fn(async () => {
      state.fs = el
    })
    await expect(requestElementFullscreen(el, doc)).resolves.toBe(true)

    const refused = document.createElement('div')
    refused.requestFullscreen = vi.fn(() => Promise.reject(new TypeError('Permissions check failed')))
    await expect(requestElementFullscreen(refused, fakeDoc({}))).resolves.toBe(false)

    const unsupported = document.createElement('div')
    Object.defineProperty(unsupported, 'requestFullscreen', { value: undefined })
    await expect(requestElementFullscreen(unsupported, fakeDoc({}))).resolves.toBe(false)
  })

  it('shows and hides the top-layer expanded view, cleaning up the popover attribute', () => {
    const el = document.createElement('div')
    let open = false
    el.showPopover = vi.fn(() => {
      open = true
    })
    el.hidePopover = vi.fn(() => {
      open = false
    })
    vi.spyOn(el, 'matches').mockImplementation((selector: string) => selector === ':popover-open' && open)
    expect(showExpandedLayer(el)).toBe(true)
    expect(el.getAttribute('popover')).toBe('manual')
    hideExpandedLayer(el)
    expect(el.hidePopover).toHaveBeenCalled()
    expect(el.hasAttribute('popover')).toBe(false)
  })

  it('reports no layer support without the Popover API', () => {
    const el = document.createElement('div')
    Object.defineProperty(el, 'showPopover', { value: undefined })
    expect(showExpandedLayer(el)).toBe(false)
    expect(el.hasAttribute('popover')).toBe(false)
  })
})
