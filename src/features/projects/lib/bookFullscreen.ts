/**
 * Element fullscreen with the Safari prefix, and the expanded-view fallback
 * used where element fullscreen is unavailable or refused (iPhone Safari,
 * embedded browsers, permission policy).
 *
 * The fallback puts the scene in the browser's top layer with the Popover
 * API: the element keeps its place in the React tree (the WebGL canvas is
 * never re-parented or remounted), and the top layer escapes the GSAP
 * transforms, `overflow: hidden` and stacking contexts of the pinned panel
 * that would otherwise trap a `position: fixed` overlay.
 */

type LegacyDocument = Document & {
  webkitFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void> | void
  webkitFullscreenEnabled?: boolean
}

type LegacyElement = HTMLElement & {
  webkitRequestFullscreen?: () => Promise<void> | void
}

/** Set on <html> while the book is expanded; scroll-driven scenes stand still. */
export const BOOK_EXPANDED_ATTRIBUTE = 'data-projects-book-expanded'

export function isBookExpanded(root: Element = document.documentElement): boolean {
  return root.hasAttribute(BOOK_EXPANDED_ATTRIBUTE)
}

export const FULLSCREEN_CHANGE_EVENTS = ['fullscreenchange', 'webkitfullscreenchange'] as const

export function getFullscreenElement(doc: Document = document): Element | null {
  return doc.fullscreenElement ?? (doc as LegacyDocument).webkitFullscreenElement ?? null
}

export function canRequestElementFullscreen(el: HTMLElement, doc: Document = document): boolean {
  const legacyDoc = doc as LegacyDocument
  const enabled = doc.fullscreenEnabled ?? legacyDoc.webkitFullscreenEnabled ?? false
  const legacyEl = el as LegacyElement
  return enabled && (typeof el.requestFullscreen === 'function' || typeof legacyEl.webkitRequestFullscreen === 'function')
}

/** Resolves true once `el` is fullscreen; false when unsupported or refused. */
export async function requestElementFullscreen(el: HTMLElement, doc: Document = document): Promise<boolean> {
  if (!canRequestElementFullscreen(el, doc)) return false
  try {
    const legacyEl = el as LegacyElement
    if (typeof el.requestFullscreen === 'function') await el.requestFullscreen({ navigationUI: 'hide' })
    else await legacyEl.webkitRequestFullscreen?.()
  } catch {
    return false
  }
  // Older WebKit resolves before switching; the change event confirms it.
  return getFullscreenElement(doc) === el || waitForFullscreenElement(el, doc)
}

function waitForFullscreenElement(el: HTMLElement, doc: Document, timeoutMs = 600): Promise<boolean> {
  return new Promise((resolve) => {
    const done = (value: boolean) => {
      clearTimeout(timer)
      for (const type of FULLSCREEN_CHANGE_EVENTS) doc.removeEventListener(type, onChange)
      resolve(value)
    }
    const onChange = () => done(getFullscreenElement(doc) === el)
    const timer = setTimeout(() => done(getFullscreenElement(doc) === el), timeoutMs)
    for (const type of FULLSCREEN_CHANGE_EVENTS) doc.addEventListener(type, onChange)
  })
}

export async function exitElementFullscreen(doc: Document = document): Promise<void> {
  if (!getFullscreenElement(doc)) return
  try {
    const legacyDoc = doc as LegacyDocument
    if (typeof doc.exitFullscreen === 'function') await doc.exitFullscreen()
    else await legacyDoc.webkitExitFullscreen?.()
  } catch {
    // Already leaving (Escape) or not ours.
  }
}

export function supportsTopLayerPopover(el: HTMLElement): boolean {
  return typeof el.showPopover === 'function' && typeof el.hidePopover === 'function'
}

/** Shows `el` in the top layer. Returns false when the Popover API is missing. */
export function showExpandedLayer(el: HTMLElement): boolean {
  if (!supportsTopLayerPopover(el)) return false
  try {
    el.setAttribute('popover', 'manual')
    el.showPopover()
    return true
  } catch {
    el.removeAttribute('popover')
    return false
  }
}

export function hideExpandedLayer(el: HTMLElement): void {
  if (!el.hasAttribute('popover')) return
  try {
    if (el.matches(':popover-open')) el.hidePopover()
  } catch {
    // ignore
  }
  el.removeAttribute('popover')
}
