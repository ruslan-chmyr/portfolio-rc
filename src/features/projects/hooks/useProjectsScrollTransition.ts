import { useLayoutEffect, type RefObject } from 'react'
import { applyProjectsStaticLayout } from '../lib/applyProjectsStaticLayout'
import { createProjectsScrollController } from '../lib/createProjectsScrollController'
import type { ProjectsPresentationMode } from '../lib/projectsScrollConfig'

export type ProjectsScrollTargets = {
  sectionRef: RefObject<HTMLElement | null>
  pinRef: RefObject<HTMLElement | null>
  panelRef: RefObject<HTMLElement | null>
}

/**
 * Apply the presentation mode to the section: the scroll-driven wipe, or the
 * static layout. `mode` comes from `useProjectsPresentation` (the single
 * source of truth); a change tears the previous mode down first.
 */
export function useProjectsScrollTransition(
  targets: ProjectsScrollTargets,
  mode: ProjectsPresentationMode,
) {
  useLayoutEffect(() => {
    const section = targets.sectionRef.current
    const pin = targets.pinRef.current
    const panel = targets.panelRef.current
    if (!section || !pin || !panel) return

    if (mode === 'static') {
      return applyProjectsStaticLayout(section, panel)
    }

    const controller = createProjectsScrollController({ section, pin, panel })
    return () => controller.dispose()
  }, [targets, mode])
}
