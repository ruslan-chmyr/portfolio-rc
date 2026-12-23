import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import {
  PORTFOLIO_SCROLL_HANDOFF_EVENT,
  PORTFOLIO_SCROLL_REENGAGE_EVENT,
} from '../../intro/lib/createIntroScrollHandoff'
import {
  buildAboutScrollTimeline,
  setAboutScrollInitialStates,
  type AboutScrollTimelineTargets,
} from './buildAboutScrollTimeline'
import {
  ABOUT_SCROLL,
  aboutPinDistances,
  aboutRevealSkillsOffset,
  isRevealGlideOvershot,
  shouldSnapReveal,
} from './aboutScrollConfig'
import { ABOUT_REVEAL_FRAME_EVENT, runWhenLayoutLive } from '../../../shared/scene/portfolioScene'
import { syncTypeClusterLayout } from './syncTypeClusterLayout'

gsap.registerPlugin(ScrollTrigger)

/** Reveal progress (0 → 1) published on the scene stack for Skills' leading edge. */
export const ABOUT_REVEAL_PROGRESS_VAR = '--about-reveal-progress'

export type AboutScrollControllerElements = {
  section: HTMLElement
  pin: HTMLElement
  stage: HTMLDivElement
  senior: HTMLElement
  frontend: HTMLElement
  engineer: HTMLElement
  content: HTMLElement
}

export type AboutScrollController = {
  dispose: () => void
}

export function createAboutScrollController(
  elements: AboutScrollControllerElements,
): AboutScrollController {
  const { section, pin, stage, senior, frontend, engineer, content } = elements
  const typeWords = [senior, frontend, engineer]

  const indexEl = section.querySelector<HTMLElement>('.about-section__index-column')
  const ambientReveal = section.querySelector<HTMLElement>('.about-tech-ambient__reveal')
  const revealEls = section.querySelectorAll<HTMLElement>('.about-content__reveal')

  const timelineTargets: AboutScrollTimelineTargets = {
    stage,
    senior,
    frontend,
    engineer,
    content,
    typeWords,
    revealEls,
    indexEl,
    ambientReveal,
  }

  // Story scrub + reveal travel while Skills rises over the pinned frame.
  // Re-measured on every ScrollTrigger refresh (resize, fonts, handoff) so the
  // pin end, reveal start and reveal offset all share the live viewport.
  let pinDistances = aboutPinDistances(window.innerHeight)
  // The scene stack (Skills → Experience → Projects) overlaps About in CSS
  // (`.about-section--reveal-pin + .portfolio-scene-stack`). The reveal
  // transform goes on the stack, not on a section: later pins (Experience
  // under Projects) must never sit inside a transformed section.
  const sibling = section.nextElementSibling
  const skillsStack =
    sibling instanceof HTMLElement && sibling.classList.contains('portfolio-scene-stack')
      ? sibling
      : null
  let revealTrigger: ScrollTrigger | undefined
  let refreshing = false

  // Visual-only smoothing of the reveal (see ABOUT_SCROLL.revealSmoothing).
  let renderedRevealProgress: number | null = null
  let revealGlide: gsap.core.Tween | undefined
  const revealMotionMq = window.matchMedia('(prefers-reduced-motion: reduce)')

  /**
   * Skills offset for reveal progress p: (viewport − reveal) · (1 − p), so
   * Skills' visual top moves viewport → 0 linearly over the reveal distance.
   * No transform at p = 1: later pins in the stack go position: fixed and
   * a transformed ancestor would capture it.
   */
  const renderRevealOffset = (progress: number) => {
    if (!skillsStack) return
    renderedRevealProgress = progress
    if (progress >= 1) {
      gsap.set(skillsStack, { clearProps: 'transform' })
      skillsStack.style.removeProperty(ABOUT_REVEAL_PROGRESS_VAR)
      return
    }
    const offset = aboutRevealSkillsOffset(window.innerHeight, pinDistances.reveal)
    gsap.set(skillsStack, { y: offset * (1 - progress) })
    // Paint-only edge details (corners, top shadow, boundary, studio light)
    // follow the same scroll progress. Unset = covered (CSS defaults to 1).
    skillsStack.style.setProperty(
      ABOUT_REVEAL_PROGRESS_VAR,
      Math.max(0, progress).toFixed(4),
    )
  }

  const stopRevealGlide = () => {
    revealGlide?.kill()
    revealGlide = undefined
  }
  const announceRevealFrame = () => window.dispatchEvent(new Event(ABOUT_REVEAL_FRAME_EVENT))

  /** Immediate: initial state, refresh, leaving the reveal, large jumps. */
  const applyRevealOffset = (progress: number) => {
    stopRevealGlide()
    renderRevealOffset(progress)
  }

  const glideOvershot = () => {
    const trigger = revealTrigger
    if (!trigger || typeof trigger.scroll !== 'function') return false
    return isRevealGlideOvershot({
      scroll: trigger.scroll(),
      start: trigger.start,
      end: trigger.end,
      viewportHeight: window.innerHeight,
    })
  }

  const followRevealProgress = (progress: number) => {
    const from = renderedRevealProgress
    if (shouldSnapReveal({ from, to: progress, reducedMotion: revealMotionMq.matches })) {
      applyRevealOffset(progress)
      return
    }
    stopRevealGlide()
    const glide = { progress: from as number }
    revealGlide = gsap.to(glide, {
      progress,
      duration: ABOUT_SCROLL.revealSmoothing,
      ease: 'power2.out',
      onUpdate: () => {
        if (refreshing || disposed) return
        // Flung well past the reveal: land now, transform-free before later pins.
        if (glideOvershot()) {
          applyRevealOffset(progress)
          announceRevealFrame()
          return
        }
        renderRevealOffset(glide.progress)
        announceRevealFrame()
      },
    })
  }

  let disposed = false
  let scrollTimeline: gsap.core.Timeline | undefined
  let pendingRelayoutFrame: number | null = null

  /**
   * Re-measure the centered cluster, then re-seed timeline start values.
   * Avoids invalidateOnRefresh silently capturing x/y:0 after a deep scrub.
   */
  const relayoutCluster = () => {
    if (disposed) return
    const progress = scrollTimeline?.progress() ?? 0
    if (!scrollTimeline) {
      syncTypeClusterLayout(stage, typeWords)
      return
    }

    scrollTimeline.invalidate()
    setAboutScrollInitialStates(timelineTargets, indexEl, ambientReveal)
    // Word x/y after this sync become the scrub "from" values (cluster → corners).
    syncTypeClusterLayout(stage, typeWords)
    scrollTimeline.progress(0, true)
    scrollTimeline.progress(progress, true)
  }

  const cancelPendingRelayout = () => {
    if (pendingRelayoutFrame == null) return
    cancelAnimationFrame(pendingRelayoutFrame)
    pendingRelayoutFrame = null
  }

  const scheduleRelayout = () => {
    if (disposed) return
    cancelPendingRelayout()
    pendingRelayoutFrame = requestAnimationFrame(() => {
      pendingRelayoutFrame = null
      if (disposed) return
      relayoutCluster()
      ScrollTrigger.refresh()
      scrollTimeline?.scrollTrigger?.update()
    })
  }

  section.classList.remove(
    'about-section--type-ready',
    'about-section--reveal-pin',
    'about-section--static',
    'about-section--mobile',
    'about-section--motion-reduced',
  )

  const ctx = gsap.context(() => {
    syncTypeClusterLayout(stage, typeWords)
    setAboutScrollInitialStates(timelineTargets, indexEl, ambientReveal)
    // Cluster again after stage entrance set — measure used identity stage inside sync.
    syncTypeClusterLayout(stage, typeWords)

    scrollTimeline = gsap.timeline({
      defaults: { ease: 'none' },
      scrollTrigger: {
        trigger: section,
        start: ABOUT_SCROLL.triggerStart,
        end: () => `+=${pinDistances.total}`,
        pin,
        scrub: ABOUT_SCROLL.scrub,
        anticipatePin: 1,
        // Manual relayoutCluster owns start-value refresh (see comment on relayoutCluster).
        invalidateOnRefresh: false,
      },
    })

    buildAboutScrollTimeline(scrollTimeline, timelineTargets)

    const aboutTrigger = scrollTimeline.scrollTrigger
    if (skillsStack && aboutTrigger) {
      // Reveal: Skills rises bottom → top over the last `reveal` px of the pin.
      // Driven from onUpdate (no attached animation, no scrub smoothing) so it
      // stays locked to native scroll and ScrollTrigger never renders it into
      // a shifted state while later triggers measure during refresh.
      revealTrigger = ScrollTrigger.create({
        trigger: section,
        start: () => aboutTrigger.end - pinDistances.reveal,
        end: () => aboutTrigger.end,
        onUpdate: (self) => {
          if (!refreshing) followRevealProgress(self.progress)
        },
      })
      applyRevealOffset(revealTrigger.progress)
    }

    const progress = scrollTimeline.scrollTrigger?.progress ?? 0
    scrollTimeline.progress(progress)
    section.classList.add('about-section--type-ready', 'about-section--reveal-pin')
  }, section)

  // Later triggers (Experience / Projects pins) must measure untransformed layout.
  const onRefreshInit = () => {
    refreshing = true
    stopRevealGlide()
    pinDistances = aboutPinDistances(window.innerHeight)
    if (skillsStack && revealTrigger) gsap.set(skillsStack, { clearProps: 'transform' })
  }
  const onRefreshDone = () => {
    refreshing = false
    if (!disposed && revealTrigger) applyRevealOffset(revealTrigger.progress)
  }
  ScrollTrigger.addEventListener('refreshInit', onRefreshInit)
  ScrollTrigger.addEventListener('refresh', onRefreshDone)

  const onHandoff = () => scheduleRelayout()
  const onReengage = () => scheduleRelayout()
  window.addEventListener(PORTFOLIO_SCROLL_HANDOFF_EVENT, onHandoff)
  window.addEventListener(PORTFOLIO_SCROLL_REENGAGE_EVENT, onReengage)

  const relayoutAfterResize = () => {
    if (disposed) return
    relayoutCluster()
    ScrollTrigger.refresh()
  }
  // Fullscreen / expanded Projects book: re-layout once the page is live again.
  const onResize = () => runWhenLayoutLive(relayoutAfterResize)
  window.addEventListener('resize', onResize)

  const fontsReady =
    typeof document !== 'undefined' && document.fonts?.ready
      ? document.fonts.ready.then(() => {
          if (disposed || !scrollTimeline) return
          relayoutCluster()
          ScrollTrigger.refresh()
        })
      : null

  const dispose = () => {
    if (disposed) return
    disposed = true
    stopRevealGlide()
    cancelPendingRelayout()
    window.removeEventListener(PORTFOLIO_SCROLL_HANDOFF_EVENT, onHandoff)
    window.removeEventListener(PORTFOLIO_SCROLL_REENGAGE_EVENT, onReengage)
    window.removeEventListener('resize', onResize)
    ScrollTrigger.removeEventListener('refreshInit', onRefreshInit)
    ScrollTrigger.removeEventListener('refresh', onRefreshDone)
    void fontsReady
    ctx.revert()
    if (skillsStack) {
      gsap.set(skillsStack, { clearProps: 'transform' })
      skillsStack.style.removeProperty(ABOUT_REVEAL_PROGRESS_VAR)
    }
    // Restore flow first: dropping `--reveal-pin` removes the stack's -100vh
    // overlap, so the final refresh must measure the post-dispose layout.
    section.classList.remove(
      'about-section--static',
      'about-section--type-ready',
      'about-section--reveal-pin',
      'about-section--mobile',
      'about-section--motion-reduced',
    )
    ScrollTrigger.refresh()
  }

  return { dispose }
}
