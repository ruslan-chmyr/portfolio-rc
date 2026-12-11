import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  PORTFOLIO_SCROLL_HANDOFF_EVENT,
  PORTFOLIO_SCROLL_REENGAGE_EVENT,
} from '../../intro/lib/createIntroScrollHandoff'
import {
  cancelScheduledScrollTriggerRefresh,
  scheduleScrollTriggerRefresh,
  setProjectsNavOwned,
  setProjectsSceneActive,
} from '../../../shared/scene/portfolioScene'
import {
  PROJECTS_SCROLL,
  projectsExitStartsAt,
  projectsNavReadyProgress,
  projectsTotalPinDistancePx,
} from './projectsScrollConfig'

gsap.registerPlugin(ScrollTrigger)

/** @deprecated Prefer shared/scene/portfolioScene — kept for existing imports. */
export {
  PROJECTS_SCENE_DATASET_KEY,
  isProjectsSceneActive,
} from '../../../shared/scene/portfolioScene'

export type ProjectsScrollControllerElements = {
  section: HTMLElement
  pin: HTMLElement
  panel: HTMLElement
}

export type ProjectsScrollController = {
  dispose: () => void
}

/**
 * Pins Projects and scrubs the blue panel over Experience, then exits left/up
 * into Contact. Experience is pinned (no spacer) on its last viewport so the
 * wipe shares one scene; it starts only once the Experience timeline is done
 * (CSS tail on Experience — see portfolio.css).
 *
 * Ownership:
 * - Experience is held in place; only its content opacity is scrubbed out
 *   under the panel (never its layout or timeline).
 * - Contact stays in stable document flow; its CSS underlap places it under
 *   the Projects pin spacer so the exit flight uncovers it. We never animate
 *   neighbour layout (margin/transform) during the scrub — that would shift
 *   ScrollTrigger geometry (transforms capture `position: fixed` pins).
 */
export function createProjectsScrollController(
  elements: ProjectsScrollControllerElements,
): ProjectsScrollController {
  const { section, pin, panel } = elements

  let disposed = false

  section.classList.remove('projects-section--static')
  section.dataset.projectsMotion = 'scroll'
  setProjectsSceneActive(section, false)
  setProjectsNavOwned(false)
  const navReadyProgress = projectsNavReadyProgress()

  const syncProjectsOwnership = (self: ScrollTrigger) => {
    setProjectsSceneActive(section, self.isActive)
    // Keep Experience chrome until the wipe is almost finished; drop nav on reverse.
    setProjectsNavOwned(self.isActive && self.progress >= navReadyProgress)
  }

  const experience = document.getElementById('experience')
  const experienceContent = experience?.querySelector<HTMLElement>(
    '.experience-section__inner',
  )

  const refreshState = { raf: 0, pending: false }

  const syncPinViewportHeight = () => {
    // Match the live layout viewport — CSS dvh can undershoot and leave a
    // strip of the previous scene painted under the pinned Projects scene.
    const height = Math.round(window.innerHeight)
    pin.style.height = `${height}px`
    pin.style.minHeight = `${height}px`
  }

  const ctx = gsap.context(() => {
    syncPinViewportHeight()
    // Lock pixel x/y to 0 — ScrollTrigger invalidateOnRefresh can otherwise
    // bake the live matrix into `x` while xPercent keeps tweening (double offset).
    gsap.set(panel, {
      x: 0,
      y: 0,
      xPercent: 100,
      yPercent: 0,
      force3D: true,
    })
    gsap.set(pin, {
      backgroundColor: 'transparent',
      autoAlpha: 1,
    })

    // Experience pin: hold its last viewport under Projects without adding
    // document spacing. Starts as Projects' section top reaches the viewport
    // top (Projects overlaps Experience by one viewport). End covers the
    // Projects trigger offset (top+=12vh) + full entrance/exit scrub.
    if (experience) {
      ScrollTrigger.create({
        trigger: experience,
        start: 'bottom bottom',
        end: () => {
          const total = projectsTotalPinDistancePx(window.innerHeight)
          const triggerPad = window.innerHeight * 0.12
          return `+=${total + triggerPad}`
        },
        pin: true,
        pinSpacing: false,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      })
    }

    const timeline = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: section,
        start: PROJECTS_SCROLL.triggerStart,
        end: () => `+=${projectsTotalPinDistancePx(window.innerHeight)}`,
        pin,
        scrub: PROJECTS_SCROLL.scrub,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onRefresh: (self) => {
          syncPinViewportHeight()
          syncProjectsOwnership(self)
          syncWillChange(panel, self.progress)
        },
        onToggle: (self) => {
          syncProjectsOwnership(self)
        },
        onUpdate: (self) => {
          syncProjectsOwnership(self)
          syncWillChange(panel, self.progress)
        },
      },
    })

    // 1) Blue panel wipes in over the pinned Experience scene.
    timeline.fromTo(
      panel,
      { x: 0, y: 0, xPercent: 100, yPercent: 0 },
      {
        x: 0,
        y: 0,
        xPercent: 0,
        yPercent: 0,
        duration: PROJECTS_SCROLL.panelSlideDuration,
        force3D: true,
        immediateRender: false,
      },
      0,
    )

    // 2) Experience content fades under the wipe (opacity only — no layout).
    if (experienceContent) {
      timeline.fromTo(
        experienceContent,
        { autoAlpha: 1 },
        {
          autoAlpha: 0,
          duration: PROJECTS_SCROLL.experienceFadeDuration,
          immediateRender: false,
        },
        PROJECTS_SCROLL.experienceFadeAt,
      )
    }

    // 3) Navy pin backdrop arrives later so early gutters still show Experience.
    timeline.fromTo(
      pin,
      { backgroundColor: 'transparent', autoAlpha: 1 },
      {
        backgroundColor: PROJECTS_SCROLL.sceneBackdrop,
        autoAlpha: 1,
        duration: PROJECTS_SCROLL.pinBackdropDuration,
        immediateRender: false,
      },
      PROJECTS_SCROLL.pinBackdropAt,
    )

    const exitAt = projectsExitStartsAt()

    timeline.to(
      {},
      { duration: PROJECTS_SCROLL.settleHoldDuration },
      exitAt - PROJECTS_SCROLL.settleHoldDuration,
    )

    // 4) Projects leaves left + up; pin fades to uncover underlapped Contact.
    timeline.to(
      panel,
      {
        x: 0,
        y: 0,
        xPercent: PROJECTS_SCROLL.exitXPercent,
        yPercent: PROJECTS_SCROLL.exitYPercent,
        duration: PROJECTS_SCROLL.exitDuration,
        force3D: true,
        immediateRender: false,
      },
      exitAt,
    )

    timeline.to(
      pin,
      {
        autoAlpha: 0,
        duration: PROJECTS_SCROLL.exitFadeDuration,
        immediateRender: false,
      },
      exitAt + PROJECTS_SCROLL.exitFadeAt,
    )
  }, section)

  const requestRefresh = () => {
    if (disposed) return
    scheduleScrollTriggerRefresh(
      refreshState,
      () => !disposed,
      () => {
        syncPinViewportHeight()
      },
    )
  }

  window.addEventListener('resize', requestRefresh)
  window.addEventListener(PORTFOLIO_SCROLL_HANDOFF_EVENT, requestRefresh)
  window.addEventListener(PORTFOLIO_SCROLL_REENGAGE_EVENT, requestRefresh)

  requestRefresh()

  return {
    dispose: () => {
      if (disposed) return
      disposed = true
      cancelScheduledScrollTriggerRefresh(refreshState)
      window.removeEventListener('resize', requestRefresh)
      window.removeEventListener(PORTFOLIO_SCROLL_HANDOFF_EVENT, requestRefresh)
      window.removeEventListener(PORTFOLIO_SCROLL_REENGAGE_EVENT, requestRefresh)
      panel.style.willChange = ''
      pin.style.height = ''
      pin.style.minHeight = ''
      setProjectsSceneActive(section, false)
      setProjectsNavOwned(false)
      ctx.revert()
      delete section.dataset.projectsMotion
      ScrollTrigger.refresh()
    },
  }
}

function syncWillChange(panel: HTMLElement, progress: number) {
  const active = progress > 0.001 && progress < 0.999
  panel.style.willChange = active ? 'transform' : ''
}
