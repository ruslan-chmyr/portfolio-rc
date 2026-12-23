import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ABOUT_REVEAL_FRAME_EVENT } from '../../../shared/scene/portfolioScene'
import {
  resolveSkillsHandoffPhase,
  shouldStartSkillsEntrance,
  SKILLS_HANDOFF,
  type SkillsHandoffGeometry,
  type SkillsHandoffPhase,
} from './skillsSceneHandoffPolicy'

gsap.registerPlugin(ScrollTrigger)

export type SkillsSceneHandoff = {
  dispose: () => void
  getPhase: () => SkillsHandoffPhase
}

export type SkillsSceneHandoffOptions = {
  section: HTMLElement
  /** Fired once Skills has risen far enough for its content entrance. */
  onReveal?: () => void
}

function isLaterSceneInView(experience: HTMLElement | null, viewportHeight: number) {
  // Experience follows Skills in normal flow — once it is well in view,
  // Skills is behind us.
  if (!experience) return false
  return (
    experience.getBoundingClientRect().top <
    viewportHeight * SKILLS_HANDOFF.laterSceneBlockTopFactor
  )
}

/**
 * Desktop Skills scene. About → Skills: Skills rises over the pinned About
 * frame (CSS overlap + About-owned reveal offset); one observer ScrollTrigger
 * publishes `data-skills-handoff` and starts the one-shot content entrance.
 * Skills → Experience: a short CSS sticky settled hold (`.skills-scene-hold`,
 * see SKILLS_HANDOFF.settledHoldViewportFactor), then plain document flow —
 * no pin, no overlap.
 * Nothing here writes scroll, so global navigation keeps scroll ownership.
 */
export function createSkillsSceneHandoff(
  options: SkillsSceneHandoffOptions,
): SkillsSceneHandoff {
  const { section, onReveal } = options
  const experience = document.getElementById('experience')

  let disposed = false
  let phase: SkillsHandoffPhase = 'idle'
  let revealed = false
  let pendingSyncRaf = 0

  const setPhase = (next: SkillsHandoffPhase) => {
    phase = next
    if (section.dataset.skillsHandoff !== next) section.dataset.skillsHandoff = next
  }
  setPhase('idle')

  const readGeometry = (): SkillsHandoffGeometry => {
    const viewportHeight = window.innerHeight
    return {
      skillsTop: section.getBoundingClientRect().top,
      viewportHeight,
      laterSceneActive: isLaterSceneInView(experience, viewportHeight),
    }
  }

  const sync = () => {
    if (disposed) return
    const geometry = readGeometry()
    setPhase(resolveSkillsHandoffPhase(geometry))
    if (!revealed && shouldStartSkillsEntrance(geometry)) {
      revealed = true
      onReveal?.()
    }
  }

  /*
   * Coalesce to the next frame: pins and later triggers settle their own
   * geometry in the same tick, possibly after our callback runs.
   */
  const scheduleSync = () => {
    if (disposed || pendingSyncRaf) return
    pendingSyncRaf = requestAnimationFrame(() => {
      pendingSyncRaf = 0
      sync()
    })
  }

  // Observes from the moment Skills enters the viewport to the end of the page.
  const trigger = ScrollTrigger.create({
    trigger: section,
    start: 'top bottom',
    end: 'max',
    onUpdate: scheduleSync,
    onToggle: scheduleSync,
    onRefresh: scheduleSync,
  })

  // The About → Skills reveal glides the stack after scroll stops: re-read then too.
  window.addEventListener(ABOUT_REVEAL_FRAME_EVENT, scheduleSync)

  // Deep links / restored scroll: resolve phase and entrance on mount.
  scheduleSync()

  return {
    getPhase: () => phase,
    dispose: () => {
      if (disposed) return
      disposed = true
      trigger.kill()
      window.removeEventListener(ABOUT_REVEAL_FRAME_EVENT, scheduleSync)
      if (pendingSyncRaf) cancelAnimationFrame(pendingSyncRaf)
      pendingSyncRaf = 0
      delete section.dataset.skillsHandoff
    },
  }
}
