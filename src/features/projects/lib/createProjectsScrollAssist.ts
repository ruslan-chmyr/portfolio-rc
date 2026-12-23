import gsap from 'gsap'
import type { ScrollTrigger } from 'gsap/ScrollTrigger'
import { isPortfolioNavSessionActive } from '../../../app/portfolio/lib/portfolioNavSession'
import {
  PROJECTS_CONTINUE_EVENT,
  setProjectsSettled,
} from '../../../shared/scene/portfolioScene'
import { isBookExpanded } from './bookFullscreen'
import {
  PROJECTS_ASSIST,
  isProjectsSceneSettled,
  projectsAssistAnchors,
  projectsNavLandingProgress,
  resolveProjectsAssistTarget,
  type ProjectsAssistTarget,
} from './projectsScrollConfig'

export type ProjectsScrollAssist = {
  /** Re-evaluate settled state (call on trigger / rendered timeline updates). */
  sync: () => void
  /** Smoothly complete the exit flight into Contact. */
  continueToContact: () => void
  dispose: () => void
}

type AssistDeps = {
  /** The Projects pin trigger (start / end / progress). */
  getTrigger: () => ScrollTrigger | undefined
  /** Rendered (scrub-smoothed) timeline progress. */
  getRenderedProgress: () => number
}

const SCROLL_KEYS = new Set([
  'ArrowDown',
  'ArrowUp',
  'PageDown',
  'PageUp',
  'Home',
  'End',
  ' ',
  'Spacebar',
])

/** Focus targets that own Space themselves (never steal the shortcut). */
const INTERACTIVE_SELECTOR = [
  'input',
  'textarea',
  'select',
  'button',
  'a[href]',
  'summary',
  'label',
  '[contenteditable]:not([contenteditable="false"])',
  '[role="button"]',
  '[role="link"]',
  '[role="textbox"]',
  '[role="slider"]',
  '[role="checkbox"]',
  '[role="menuitem"]',
  '[role="tab"]',
  '.project-book-scene',
].join(',')

export function isSpaceOwnedByTarget(target: EventTarget | null): boolean {
  return target instanceof Element && target.closest(INTERACTIVE_SELECTOR) != null
}

function readScrollY(): number {
  return window.scrollY || document.documentElement.scrollTop || 0
}

function writeScrollY(y: number): void {
  // `instant` bypasses any CSS smooth scroll-behavior on the root.
  window.scrollTo({ top: y, left: 0, behavior: 'instant' as ScrollBehavior })
}

/**
 * Interruptible, scroll-assisted completion of the Projects flights.
 *
 * - Native scroll stays the source of truth: the assist only tweens
 *   `window.scrollY` to the next resting frame (Experience frame, settled
 *   Projects, Contact) once the user has moved a small share into a flight.
 * - Opposing wheel / touch / scroll keys / pointer interrupt it at once.
 * - Same-direction wheel during the assist, and trackpad momentum right after
 *   a settled landing, are absorbed until the gesture ends (gap between wheel
 *   events), so momentum never chains into the next transition.
 * - Programmatic navigation sessions always win (no assist while active).
 */
export function createProjectsScrollAssist(deps: AssistDeps): ProjectsScrollAssist {
  const anchors = projectsAssistAnchors()
  const proxy = { y: 0 }
  let tween: gsap.core.Tween | null = null
  let assistDirection = 0
  let lastY = readScrollY()
  let lastDirection = 0
  let lastWheelAt = 0
  let lastWheelAbs = 0
  /** When the post-landing momentum guard gives up (performance.now ms). */
  let momentumGuardUntil = 0
  /** Direction of residual momentum to absorb after a settled landing. */
  let momentumGuard = 0
  let pointerDown = false
  let touchActive = false
  let disposed = false

  const targetY = (target: ProjectsAssistTarget): number | null => {
    const trigger = deps.getTrigger()
    if (!trigger || !Number.isFinite(trigger.start) || !Number.isFinite(trigger.end)) {
      return null
    }
    const span = trigger.end - trigger.start
    if (target === 'experience') return trigger.start
    if (target === 'contact') return trigger.end
    return trigger.start + span * projectsNavLandingProgress()
  }

  const sync = () => {
    if (disposed) return
    const trigger = deps.getTrigger()
    const settled =
      !tween &&
      trigger != null &&
      trigger.isActive &&
      isProjectsSceneSettled({
        progress: trigger.progress,
        rendered: deps.getRenderedProgress(),
        anchors,
      })
    setProjectsSettled(settled)
  }

  const stop = () => {
    tween?.kill()
    tween = null
    assistDirection = 0
    lastY = readScrollY()
    sync()
  }

  const run = (target: ProjectsAssistTarget) => {
    const to = targetY(target)
    if (to == null) return
    const from = readScrollY()
    const distance = Math.abs(to - from)
    if (distance < 1) return

    tween?.kill()
    assistDirection = Math.sign(to - from)
    momentumGuard = 0
    proxy.y = from
    setProjectsSettled(false)
    const duration = Math.min(
      PROJECTS_ASSIST.maxDuration,
      Math.max(PROJECTS_ASSIST.minDuration, distance / PROJECTS_ASSIST.pxPerSecond),
    )
    tween = gsap.to(proxy, {
      y: to,
      duration,
      ease: PROJECTS_ASSIST.ease,
      overwrite: true,
      onUpdate: () => writeScrollY(proxy.y),
      onComplete: () => {
        tween = null
        // Momentum after landing on the resting Projects frame must not
        // chain into the exit (or back into the entrance).
        momentumGuard = target === 'settled' ? assistDirection : 0
        momentumGuardUntil = performance.now() + PROJECTS_ASSIST.momentumMaxMs
        assistDirection = 0
        lastY = readScrollY()
        sync()
      },
    })
  }

  const evaluate = () => {
    // The book is fullscreen / expanded: the scene behind stands still.
    if (isBookExpanded()) return
    if (tween || pointerDown || touchActive || isPortfolioNavSessionActive()) return
    const trigger = deps.getTrigger()
    if (!trigger) return
    const target = resolveProjectsAssistTarget({
      progress: trigger.progress,
      direction: lastDirection,
      anchors,
    })
    if (target) run(target)
  }

  const onScroll = () => {
    if (tween) return
    const y = readScrollY()
    const delta = y - lastY
    lastY = y
    if (Math.abs(delta) < 0.5) return
    lastDirection = Math.sign(delta)
    evaluate()
  }

  const absorb = (event: WheelEvent) => {
    event.preventDefault()
    // Window capture runs first: keep the book canvas from zooming on it too.
    event.stopImmediatePropagation()
  }

  const onWheel = (event: WheelEvent) => {
    const now = performance.now()
    const gap = now - lastWheelAt
    lastWheelAt = now
    const magnitude = Math.abs(event.deltaY)
    const previousMagnitude = lastWheelAbs
    lastWheelAbs = magnitude
    const direction = Math.sign(event.deltaY)
    if (direction === 0) return

    if (tween) {
      if (direction === assistDirection) absorb(event)
      else stop()
      return
    }

    if (momentumGuard !== 0) {
      const newGesture =
        direction !== momentumGuard ||
        now > momentumGuardUntil ||
        (gap > PROJECTS_ASSIST.gestureGapMs && magnitude >= previousMagnitude)
      if (newGesture) {
        momentumGuard = 0
        return
      }
      absorb(event)
    }
  }

  const onTouchStart = () => {
    touchActive = true
    momentumGuard = 0
    if (tween) stop()
  }
  const onTouchEnd = () => {
    touchActive = false
  }

  const onPointerDown = () => {
    pointerDown = true
    if (tween) stop()
  }
  const onPointerUp = () => {
    if (!pointerDown) return
    pointerDown = false
    // A scrollbar drag may end inside a flight with no further scroll event.
    lastY = readScrollY()
    evaluate()
  }

  const continueToContact = () => {
    if (disposed || isPortfolioNavSessionActive() || isBookExpanded()) return
    run('contact')
  }

  const onKeyDown = (event: KeyboardEvent) => {
    if (isBookExpanded()) return
    const isSpace = event.key === ' ' || event.key === 'Spacebar'
    if (
      isSpace &&
      !event.repeat &&
      !event.shiftKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.altKey &&
      document.documentElement.getAttribute('data-projects-settled') === 'true' &&
      !isSpaceOwnedByTarget(event.target)
    ) {
      // Handled shortcut only: Space → complete the exit into Contact.
      event.preventDefault()
      continueToContact()
      return
    }
    if (SCROLL_KEYS.has(event.key)) {
      momentumGuard = 0
      if (tween) stop()
    }
  }

  const onContinue = () => continueToContact()

  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('wheel', onWheel, { passive: false, capture: true })
  window.addEventListener('touchstart', onTouchStart, { passive: true, capture: true })
  window.addEventListener('touchend', onTouchEnd, { passive: true, capture: true })
  window.addEventListener('touchcancel', onTouchEnd, { passive: true, capture: true })
  window.addEventListener('pointerdown', onPointerDown, { capture: true })
  window.addEventListener('pointerup', onPointerUp, { capture: true })
  window.addEventListener('pointercancel', onPointerUp, { capture: true })
  // Capture: the shortcut decides before the book's own window key handler.
  window.addEventListener('keydown', onKeyDown, { capture: true })
  window.addEventListener(PROJECTS_CONTINUE_EVENT, onContinue)

  return {
    sync,
    continueToContact,
    dispose: () => {
      if (disposed) return
      disposed = true
      tween?.kill()
      tween = null
      setProjectsSettled(false)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('wheel', onWheel, { capture: true })
      window.removeEventListener('touchstart', onTouchStart, { capture: true })
      window.removeEventListener('touchend', onTouchEnd, { capture: true })
      window.removeEventListener('touchcancel', onTouchEnd, { capture: true })
      window.removeEventListener('pointerdown', onPointerDown, { capture: true })
      window.removeEventListener('pointerup', onPointerUp, { capture: true })
      window.removeEventListener('pointercancel', onPointerUp, { capture: true })
      window.removeEventListener('keydown', onKeyDown, { capture: true })
      window.removeEventListener(PROJECTS_CONTINUE_EVENT, onContinue)
    },
  }
}
