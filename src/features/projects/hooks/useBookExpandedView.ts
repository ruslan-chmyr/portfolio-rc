import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { freezePageLayout, runWhenLayoutLive } from '../../../shared/scene/portfolioScene'
import {
  BOOK_EXPANDED_ATTRIBUTE,
  exitElementFullscreen,
  FULLSCREEN_CHANGE_EVENTS,
  getFullscreenElement,
  hideExpandedLayer,
  requestElementFullscreen,
  showExpandedLayer,
} from '../lib/bookFullscreen'

/**
 * - `native`: element fullscreen (Fullscreen API).
 * - `layer`: top-layer expanded view (Popover API) where fullscreen is
 *   unavailable or refused.
 * - `inline`: last resort for browsers with neither: a fixed overlay (CSS).
 */
export type BookExpandedMode = 'native' | 'layer' | 'inline'


const SCROLL_KEYS = new Set(['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' ', 'Spacebar'])

function isEditable(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
  )
}

/** Can this element scroll vertically itself (the 2D fallback's long copy)? */
function scrollsItself(el: HTMLElement): boolean {
  return el.scrollHeight > el.clientHeight + 1 && getComputedStyle(el).overflowY !== 'hidden'
}

/**
 * Whether a wheel / touch scroll would reach the page behind the expanded
 * book. Inside a scene that scrolls itself the scene keeps it
 * (`overscroll-behavior: contain` stops chaining); everything else is blocked.
 */
export function wouldScrollPageBehind(target: EventTarget | null, root: HTMLElement): boolean {
  if (!(target instanceof Node) || !root.contains(target)) return true
  return !scrollsItself(root)
}

export type BookExpandedView = {
  mode: BookExpandedMode | null
  expanded: boolean
  toggle: () => void
  exit: () => void
}

/**
 * Fullscreen / expanded view for the Projects book (3D scene and 2D fallback).
 *
 * The page underneath stands still while expanded: page scroll input is
 * swallowed, the Projects scroll assist pauses (`BOOK_EXPANDED_ATTRIBUTE`),
 * and page layout is frozen (`freezePageLayout`): refreshes wait until it ends.
 * On exit the scroll position is restored if anything moved it, so the
 * panel, the selected project and the navigation are exactly as before.
 */
export function useBookExpandedView(rootRef: RefObject<HTMLElement | null>): BookExpandedView {
  const [mode, setMode] = useState<BookExpandedMode | null>(null)
  const modeRef = useRef<BookExpandedMode | null>(null)
  const savedScrollY = useRef(0)
  const busy = useRef(false)

  const apply = useCallback((next: BookExpandedMode | null) => {
    modeRef.current = next
    setMode(next)
  }, [])

  const restoreScroll = useCallback(() => {
    const target = savedScrollY.current
    // After fullscreen: let the window size and deferred refreshes settle first.
    runWhenLayoutLive(() => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (modeRef.current !== null) return
          if (Math.abs(window.scrollY - target) > 1) {
            window.scrollTo({ top: target, left: 0, behavior: 'instant' as ScrollBehavior })
          }
        }),
      )
    })
  }, [])

  const exit = useCallback(() => {
    const root = rootRef.current
    const current = modeRef.current
    if (!current) return
    if (current === 'native') {
      // `fullscreenchange` finishes the exit (also for Escape / browser UI).
      void exitElementFullscreen()
      return
    }
    if (root) hideExpandedLayer(root)
    apply(null)
    restoreScroll()
  }, [apply, restoreScroll, rootRef])

  const enter = useCallback(async () => {
    const root = rootRef.current
    if (!root || modeRef.current || busy.current) return
    busy.current = true
    savedScrollY.current = window.scrollY
    try {
      if (await requestElementFullscreen(root)) {
        apply('native')
        return
      }
      apply(showExpandedLayer(root) ? 'layer' : 'inline')
    } finally {
      busy.current = false
    }
  }, [apply, rootRef])

  const toggle = useCallback(() => {
    if (modeRef.current) exit()
    else void enter()
  }, [enter, exit])

  // Native fullscreen ends through the browser too (Escape, system UI).
  useEffect(() => {
    const onChange = () => {
      if (modeRef.current !== 'native') return
      if (getFullscreenElement() === rootRef.current) return
      apply(null)
      restoreScroll()
    }
    for (const type of FULLSCREEN_CHANGE_EVENTS) document.addEventListener(type, onChange)
    return () => {
      for (const type of FULLSCREEN_CHANGE_EVENTS) document.removeEventListener(type, onChange)
    }
  }, [apply, restoreScroll, rootRef])

  // While expanded: page flag, Escape for non-native modes, frozen page scroll.
  useEffect(() => {
    if (!mode) return
    const html = document.documentElement
    html.setAttribute(BOOK_EXPANDED_ATTRIBUTE, mode)
    const releaseLayout = freezePageLayout()

    const onKeyDownCapture = (event: KeyboardEvent) => {
      // Native fullscreen: the browser consumes Escape and exits.
      if (event.key === 'Escape' && mode !== 'native') {
        event.preventDefault()
        // Exit the view only; the book's own Escape (close book) must not run.
        event.stopImmediatePropagation()
        exit()
      }
    }
    // Bubble phase: the book's own keys (arrows turn pages) run first.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || isEditable(event.target)) return
      if (SCROLL_KEYS.has(event.key)) event.preventDefault()
    }
    const root = rootRef.current
    const onWheel = (event: WheelEvent) => {
      if (root && wouldScrollPageBehind(event.target, root)) event.preventDefault()
    }
    const onTouchMove = (event: TouchEvent) => {
      if (root && wouldScrollPageBehind(event.target, root)) event.preventDefault()
    }

    // The browser can close the top layer on its own (element removed, page
    // hidden): keep React state in step.
    const onToggle = (event: Event) => {
      if ((event as Event & { newState?: string }).newState !== 'closed' || modeRef.current !== 'layer') return
      if (root) root.removeAttribute('popover')
      apply(null)
      restoreScroll()
    }
    if (mode === 'layer') root?.addEventListener('toggle', onToggle)

    window.addEventListener('keydown', onKeyDownCapture, { capture: true })
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => {
      html.removeAttribute(BOOK_EXPANDED_ATTRIBUTE)
      // Deferred refreshes (if the window changed meanwhile) run now.
      releaseLayout()
      window.removeEventListener('keydown', onKeyDownCapture, { capture: true })
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('touchmove', onTouchMove)
      root?.removeEventListener('toggle', onToggle)
    }
  }, [apply, exit, mode, restoreScroll, rootRef])

  // Unmount while expanded (e.g. viewport crosses to the 2D layout): leave cleanly.
  useEffect(() => {
    const root = rootRef.current
    return () => {
      if (modeRef.current === 'native' && getFullscreenElement() === root) void exitElementFullscreen()
      if (root) hideExpandedLayer(root)
      modeRef.current = null
    }
  }, [rootRef])

  return { mode, expanded: mode !== null, toggle, exit }
}
