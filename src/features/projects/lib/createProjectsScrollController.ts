import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  PORTFOLIO_SCROLL_HANDOFF_EVENT,
  PORTFOLIO_SCROLL_REENGAGE_EVENT,
} from '../../intro/lib/createIntroScrollHandoff'
import {
  cancelScheduledScrollTriggerRefresh,
  scheduleScrollTriggerRefresh,
  setProjectsBookStaged,
  setProjectsNavOwned,
  setProjectsSceneActive,
} from '../../../shared/scene/portfolioScene'
import {
  createProjectsScrollAssist,
  type ProjectsScrollAssist,
} from './createProjectsScrollAssist'
import {
  PROJECTS_SCROLL,
  projectsBookStageProgress,
  projectsExitStartsAt,
  projectsNavReadyProgress,
  projectsTotalPinDistancePx,
} from './projectsScrollConfig'

gsap.registerPlugin(ScrollTrigger)

/** Rendered (scrub-smoothed) timeline progress treated as "exit finished". */
const PROJECTS_EXIT_RENDERED_DONE = 0.999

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
 * Pins Projects and flies the blue panel in diagonally (bottom-right → rest)
 * over Experience, then out on the same vector (rest → top-left) into Contact. Experience is pinned (no spacer) on its last viewport so the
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
  setProjectsBookStaged(false)
  const navReadyProgress = projectsNavReadyProgress()
  const bookStageProgress = projectsBookStageProgress()

  let scrollTimeline: gsap.core.Timeline | undefined
  // Scroll-assisted flight completion + settled state (desktop scroll mode).
  const assist: ProjectsScrollAssist = createProjectsScrollAssist({
    getTrigger: () => scrollTimeline?.scrollTrigger,
    getRenderedProgress: () => scrollTimeline?.progress() ?? 0,
  })

  const syncProjectsOwnership = (self: ScrollTrigger) => {
    // Contact reaches the top exactly as the pin ends (one-viewport underlap),
    // so max scroll can stop a pixel short of progress 1: treat the pin as
    // finished at the same threshold as the rendered exit.
    const active = self.isActive && self.progress < PROJECTS_EXIT_RENDERED_DONE
    setProjectsSceneActive(section, active)
    // Book mounts mid-flight so it lands with the panel; reverses symmetrically.
    setProjectsBookStaged(active && self.progress >= bookStageProgress)
    // Keep Experience chrome until the wipe is almost finished; drop nav on reverse.
    // Scrub lags scroll: once the pin's scroll range ends, the panel is still
    // flying out — keep Projects chrome until the rendered exit has finished,
    // so Contact takes the nav only when it owns the viewport.
    const rendered = scrollTimeline?.progress() ?? self.progress
    const exitStillRendering =
      rendered >= navReadyProgress && rendered < PROJECTS_EXIT_RENDERED_DONE
    setProjectsNavOwned(
      (active && self.progress >= navReadyProgress) || exitStillRendering,
    )
    assist.sync()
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
      xPercent: PROJECTS_SCROLL.entranceXPercent,
      yPercent: PROJECTS_SCROLL.entranceYPercent,
      force3D: true,
    })
    gsap.set(pin, {
      backgroundColor: 'transparent',
      autoAlpha: 1,
    })

    // Experience pin: hold its last viewport under Projects without adding
    // document spacing. Starts as Projects' section top reaches the viewport
    // top (Projects overlaps Experience by one viewport) — the same scroll
    // position as the Projects pin — and ends with it.
    if (experience) {
      ScrollTrigger.create({
        trigger: experience,
        start: 'bottom bottom',
        end: () => `+=${projectsTotalPinDistancePx(window.innerHeight)}`,
        pin: true,
        pinSpacing: false,
        anticipatePin: 1,
        invalidateOnRefresh: true,
      })
    }

    const timeline = gsap.timeline({
      defaults: { ease: 'none' },
      // Re-evaluate ownership as the scrub catches up after scrolling stops.
      onUpdate: () => {
        const trigger = scrollTimeline?.scrollTrigger
        if (trigger) syncProjectsOwnership(trigger)
      },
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

    scrollTimeline = timeline

    // 1) Blue panel flies in diagonally over the pinned Experience scene —
    //    X and Y together, mirroring the exit vector, so it covers Experience
    //    progressively from the bottom-right corner.
    timeline.fromTo(
      panel,
      {
        x: 0,
        y: 0,
        xPercent: PROJECTS_SCROLL.entranceXPercent,
        yPercent: PROJECTS_SCROLL.entranceYPercent,
      },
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

    // 2) Experience content fades once fully covered (opacity only — no layout).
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

    // 3) Navy pin backdrop fills the inset gutters as the panel lands.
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
      assist.dispose()
      cancelScheduledScrollTriggerRefresh(refreshState)
      window.removeEventListener('resize', requestRefresh)
      window.removeEventListener(PORTFOLIO_SCROLL_HANDOFF_EVENT, requestRefresh)
      window.removeEventListener(PORTFOLIO_SCROLL_REENGAGE_EVENT, requestRefresh)
      panel.style.willChange = ''
      pin.style.height = ''
      pin.style.minHeight = ''
      setProjectsSceneActive(section, false)
      setProjectsNavOwned(false)
      setProjectsBookStaged(false)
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
