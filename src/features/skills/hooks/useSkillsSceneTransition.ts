import { useLayoutEffect, type RefObject } from 'react'
import { createSkillsEntranceController } from '../lib/createSkillsEntranceController'
import { createSkillsSceneHandoff } from '../lib/createSkillsSceneHandoff'
import {
  SKILLS_HANDOFF,
  skillsSettledHoldLength,
} from '../lib/skillsSceneHandoffPolicy'
import { prefersReducedMotion } from '../lib/webglSupport'
import {
  cancelScheduledScrollTriggerRefresh,
  scheduleScrollTriggerRefresh,
  type ScrollTriggerRefreshState,
} from '../../../shared/scene/portfolioScene'

export type SkillsSceneTransitionTargets = {
  sectionRef: RefObject<HTMLElement | null>
  /** Sticky container that gives Skills its short settled hold (desktop). */
  holdRef?: RefObject<HTMLElement | null>
  inspectionRef: RefObject<HTMLElement | null>
  footerRef: RefObject<HTMLElement | null>
  stageRef: RefObject<HTMLElement | null>
  storiesRef: RefObject<HTMLElement | null>
}

/**
 * Enable / disable the desktop settled hold. Returns true when layout changed
 * (later ScrollTriggers must re-measure).
 */
function applySettledHold(hold: HTMLElement | null | undefined, enabled: boolean): boolean {
  if (!hold) return false
  const was = hold.dataset.skillsHold === 'on'
  if (enabled) {
    hold.dataset.skillsHold = 'on'
    hold.style.setProperty('--skills-settled-hold', skillsSettledHoldLength())
  } else {
    delete hold.dataset.skillsHold
    hold.style.removeProperty('--skills-settled-hold')
  }
  return was !== enabled
}

/**
 * Desktop About → Skills layered reveal (scroll-observed) + one-shot entrance,
 * then a short sticky settled hold before Skills releases into normal flow.
 * Mobile / reduced-motion skip the reveal and the hold and show content immediately.
 */
export function useSkillsSceneTransition(targets: SkillsSceneTransitionTargets) {
  useLayoutEffect(() => {
    const section = targets.sectionRef.current
    if (!section) return

    const mobileMq = window.matchMedia(
      `(max-width: ${SKILLS_HANDOFF.mobileMaxWidthPx}px)`,
    )
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)')

    const hold = targets.holdRef?.current
    const refreshState: ScrollTriggerRefreshState = { raf: 0, pending: false }
    let mounted = true
    let handoff: ReturnType<typeof createSkillsSceneHandoff> | undefined
    let entrance: ReturnType<typeof createSkillsEntranceController> | undefined
    const entranceRef: {
      current: ReturnType<typeof createSkillsEntranceController> | undefined
    } = { current: undefined }

    const setup = () => {
      handoff?.dispose()
      entrance?.dispose()
      handoff = undefined
      entrance = undefined
      entranceRef.current = undefined

      const isMobile = mobileMq.matches
      const reduced = prefersReducedMotion() || motionMq.matches
      const chrome = [targets.inspectionRef.current, targets.footerRef.current].filter(
        (node): node is HTMLElement => Boolean(node),
      )

      entrance = createSkillsEntranceController(
        {
          section,
          chrome,
          keyboard: targets.stageRef.current,
          stories: targets.storiesRef.current,
        },
        { reducedMotion: reduced, isMobile },
      )
      entranceRef.current = entrance

      const enabled = !isMobile && !reduced
      // Hold padding moves Experience / Projects: re-measure their triggers.
      if (applySettledHold(hold, enabled)) {
        scheduleScrollTriggerRefresh(refreshState, () => mounted)
      }
      if (!enabled) {
        entrance.showInstant()
        return
      }

      handoff = createSkillsSceneHandoff({
        section,
        onReveal: () => {
          entranceRef.current?.playFromReveal()
        },
      })
    }

    setup()
    mobileMq.addEventListener('change', setup)
    motionMq.addEventListener('change', setup)

    return () => {
      mounted = false
      mobileMq.removeEventListener('change', setup)
      motionMq.removeEventListener('change', setup)
      cancelScheduledScrollTriggerRefresh(refreshState)
      handoff?.dispose()
      entrance?.dispose()
      applySettledHold(hold, false)
    }
  }, [targets])
}
