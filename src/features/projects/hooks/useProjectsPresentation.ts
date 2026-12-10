import { useSyncExternalStore } from 'react'
import { PROJECT_BOOK_SCENE } from '../model/projectBookConfig'
import {
  PROJECTS_SCROLL,
  selectProjectsPresentationMode,
  type ProjectsPresentationMode,
} from '../lib/projectsScrollConfig'

export const PROJECTS_MEDIA_QUERIES = {
  /** Scroll wipe off: the panel rests in place (also with reduced motion). */
  staticLayout: `(max-width: ${PROJECTS_SCROLL.mobileMaxWidthPx}px)`,
  /** Below this width the 3D book is replaced by the flat fallback. */
  bookFallback: `(max-width: ${PROJECT_BOOK_SCENE.mobileMaxWidthPx}px)`,
  reducedMotion: '(prefers-reduced-motion: reduce)',
} as const

function subscribeTo(query: string) {
  return (onChange: () => void) => {
    if (typeof window === 'undefined' || !window.matchMedia) return () => {}
    const mql = window.matchMedia(query)
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }
}

const subscribers = new Map<string, (onChange: () => void) => () => void>()

function useMediaQuery(query: string, fallback: boolean): boolean {
  let subscribe = subscribers.get(query)
  if (!subscribe) {
    subscribe = subscribeTo(query)
    subscribers.set(query, subscribe)
  }
  return useSyncExternalStore(
    subscribe,
    () =>
      typeof window !== 'undefined' && window.matchMedia
        ? window.matchMedia(query).matches
        : fallback,
    () => fallback,
  )
}

export type ProjectsPresentation = {
  /** Scroll-driven wipe, or a static panel (mobile / reduced motion). */
  mode: ProjectsPresentationMode
  /** Use the flat fallback instead of the 3D book (narrow viewports). */
  bookFallback: boolean
  reducedMotion: boolean
}

/**
 * Single source of truth for how Projects is presented. Follows viewport
 * and reduced-motion changes live, so every consumer switches together.
 */
export function useProjectsPresentation(): ProjectsPresentation {
  const narrow = useMediaQuery(PROJECTS_MEDIA_QUERIES.staticLayout, false)
  const bookFallback = useMediaQuery(PROJECTS_MEDIA_QUERIES.bookFallback, false)
  // Without matchMedia, assume reduced motion (matches the existing helpers).
  const reducedMotion = useMediaQuery(PROJECTS_MEDIA_QUERIES.reducedMotion, true)
  return {
    mode: selectProjectsPresentationMode({
      isMobile: narrow,
      prefersReducedMotion: reducedMotion,
    }),
    bookFallback,
    reducedMotion,
  }
}
