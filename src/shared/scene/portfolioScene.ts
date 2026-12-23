/**
 * Neutral portfolio scene coordination — keeps Skills / Projects / Experience
 * from importing each other's controllers for readiness and ownership flags.
 */

import { ScrollTrigger } from 'gsap/ScrollTrigger'

/** Fired when Skills entrance reaches `done`. */
export const SKILLS_ENTRANCE_DONE_EVENT = 'skills-entrance-done'

/** `documentElement.dataset` key while the Projects scrub scene owns the viewport. */
export const PROJECTS_SCENE_DATASET_KEY = 'projectsScene'

/**
 * Chrome/nav ownership — set only once the blue panel wipe is nearly complete,
 * so Experience chrome stays until Projects has almost finished covering.
 */
export const PROJECTS_NAV_DATASET_KEY = 'projectsNav'

export function isProjectsSceneActive(
  root: ParentNode = document.documentElement,
): boolean {
  if (!(root instanceof HTMLElement)) return false
  return root.dataset[PROJECTS_SCENE_DATASET_KEY] === 'active'
}

export function isProjectsNavOwned(
  root: ParentNode = document.documentElement,
): boolean {
  if (!(root instanceof HTMLElement)) return false
  return root.dataset[PROJECTS_NAV_DATASET_KEY] === 'owned'
}

export function setProjectsSceneActive(
  section: HTMLElement,
  active: boolean,
): void {
  if (active) {
    document.documentElement.dataset[PROJECTS_SCENE_DATASET_KEY] = 'active'
    section.dataset.projectsActive = 'true'
  } else {
    delete document.documentElement.dataset[PROJECTS_SCENE_DATASET_KEY]
    delete section.dataset.projectsActive
  }
}

const PROJECTS_STAGE_ATTRIBUTE = 'data-projects-stage'

/** True once the Projects entrance flight has staged the book (mid-flight). */
export function isProjectsBookStaged(
  root: ParentNode = document.documentElement,
): boolean {
  if (!(root instanceof HTMLElement)) return false
  return root.getAttribute(PROJECTS_STAGE_ATTRIBUTE) === 'book'
}

export function setProjectsBookStaged(staged: boolean): void {
  if (staged) {
    document.documentElement.setAttribute(PROJECTS_STAGE_ATTRIBUTE, 'book')
  } else {
    document.documentElement.removeAttribute(PROJECTS_STAGE_ATTRIBUTE)
  }
}

const PROJECTS_SETTLED_ATTRIBUTE = 'data-projects-settled'

/**
 * True only while the Projects panel is fully presented and at rest (scroll
 * and rendered scrub both inside the settled window). Gates book wheel /
 * pointer interaction and the continue shortcut.
 */
export function isProjectsSettled(
  root: ParentNode = document.documentElement,
): boolean {
  if (!(root instanceof HTMLElement)) return false
  return root.getAttribute(PROJECTS_SETTLED_ATTRIBUTE) === 'true'
}

export function setProjectsSettled(settled: boolean): void {
  if (settled) {
    document.documentElement.setAttribute(PROJECTS_SETTLED_ATTRIBUTE, 'true')
  } else {
    document.documentElement.removeAttribute(PROJECTS_SETTLED_ATTRIBUTE)
  }
}

/** Ask the Projects scene to complete its exit into Contact (hint click). */
export const PROJECTS_CONTINUE_EVENT = 'projects-continue'

export function setProjectsNavOwned(owned: boolean): void {
  if (owned) {
    document.documentElement.dataset[PROJECTS_NAV_DATASET_KEY] = 'owned'
  } else {
    delete document.documentElement.dataset[PROJECTS_NAV_DATASET_KEY]
  }
}

export type ScrollTriggerRefreshState = {
  raf: number
  pending: boolean
}

type RefreshWaiter = {
  state: ScrollTriggerRefreshState
  isActive: () => boolean
  before?: () => void
}

const refreshWaiters: RefreshWaiter[] = []
let sharedRefreshRaf = 0
let sharedRefreshPending = false

/**
 * True while any element is in native fullscreen. ScrollTrigger ignores
 * `resize` in this state (its own auto-refresh checks `fullscreenElement`):
 * the page behind is covered and the viewport is the screen, so measuring
 * pins now would bake fullscreen geometry into every scene.
 */
/**
 * Fired on window for each frame the About → Skills reveal glides the scene
 * stack, so geometry observers (Skills handoff) re-read the visual position.
 */
export const ABOUT_REVEAL_FRAME_EVENT = 'portfolio-about-reveal-frame'

export function isDocumentFullscreen(doc: Document = document): boolean {
  const legacy = doc as Document & { webkitFullscreenElement?: Element | null }
  return Boolean(doc.fullscreenElement ?? legacy.webkitFullscreenElement)
}

const FULLSCREEN_CHANGE_EVENTS = ['fullscreenchange', 'webkitfullscreenchange'] as const
let layoutFreezes = 0
const deferredLayoutTasks = new Set<() => void>()
let listeningForFullscreenExit = false

/**
 * Page layout is frozen while native fullscreen is on, or while a component
 * covers the page with an expanded view (`freezePageLayout`). App-level
 * refreshes and re-layouts wait: measuring now would use the wrong viewport,
 * and re-scrubbed scenes behind could hide the expanded element (an
 * inherited `visibility: hidden` from a faded pin).
 */
export function isPageLayoutFrozen(): boolean {
  return layoutFreezes > 0 || isDocumentFullscreen()
}

function flushDeferredLayoutTasks(): void {
  if (isPageLayoutFrozen()) return
  const tasks = [...deferredLayoutTasks]
  deferredLayoutTasks.clear()
  for (const run of tasks) run()
}

function onFullscreenChange(): void {
  if (isDocumentFullscreen()) return
  for (const type of FULLSCREEN_CHANGE_EVENTS) document.removeEventListener(type, onFullscreenChange)
  listeningForFullscreenExit = false
  flushDeferredLayoutTasks()
}

/**
 * Runs `task` now, or once the page layout is live again (deduplicated by
 * identity). After fullscreen the browser has restored the window size
 * before `fullscreenchange`, so the task measures the real page.
 */
export function runWhenLayoutLive(task: () => void): void {
  if (!isPageLayoutFrozen()) {
    task()
    return
  }
  deferredLayoutTasks.add(task)
  if (isDocumentFullscreen() && !listeningForFullscreenExit) {
    listeningForFullscreenExit = true
    for (const type of FULLSCREEN_CHANGE_EVENTS) document.addEventListener(type, onFullscreenChange)
  }
}

/** ScrollTrigger's default auto-refresh triggers (restored after a freeze). */
const SCROLLTRIGGER_AUTO_REFRESH_EVENTS = 'visibilitychange,DOMContentLoaded,load,resize'

/**
 * Freeze page layout until the returned release function is called
 * (idempotent). Also pauses ScrollTrigger's own resize / visibility
 * auto-refresh: a refresh briefly takes pinned elements out of their
 * pin-spacer, and removing an element from the document closes an open
 * popover or fullscreen inside it.
 */
export function freezePageLayout(): () => void {
  if (layoutFreezes === 0) ScrollTrigger.config({ autoRefreshEvents: 'DOMContentLoaded,load' })
  layoutFreezes += 1
  const size = `${window.innerWidth}x${window.innerHeight}`
  let released = false
  return () => {
    if (released) return
    released = true
    layoutFreezes = Math.max(0, layoutFreezes - 1)
    if (layoutFreezes === 0) {
      ScrollTrigger.config({ autoRefreshEvents: SCROLLTRIGGER_AUTO_REFRESH_EVENTS })
      // The window changed while frozen (rotation, resize): measure once now.
      if (`${window.innerWidth}x${window.innerHeight}` !== size) runWhenLayoutLive(() => ScrollTrigger.refresh())
    }
    if (isDocumentFullscreen()) {
      runWhenLayoutLive(() => {})
      return
    }
    flushDeferredLayoutTasks()
  }
}

function flushRefreshWaiters(): void {
  const batch = refreshWaiters.splice(0, refreshWaiters.length)
  let shouldRefresh = false
  for (const waiter of batch) {
    waiter.state.pending = false
    waiter.state.raf = 0
    if (!waiter.isActive()) continue
    waiter.before?.()
    shouldRefresh = true
  }
  if (shouldRefresh) ScrollTrigger.refresh()
}

/**
 * Coalesce global ScrollTrigger.refresh() across section controllers into one
 * call per animation frame. Optional `before` runs for active waiters only
 * (e.g. remasure thresholds) and must not call ScrollTrigger.refresh itself.
 */
export function scheduleScrollTriggerRefresh(
  state: ScrollTriggerRefreshState,
  isActive: () => boolean = () => true,
  before?: () => void,
): void {
  if (state.pending) return
  state.pending = true
  refreshWaiters.push({ state, isActive, before })

  if (sharedRefreshPending) {
    state.raf = sharedRefreshRaf
    return
  }

  sharedRefreshPending = true
  sharedRefreshRaf = window.requestAnimationFrame(() => {
    sharedRefreshRaf = 0
    if (isPageLayoutFrozen()) {
      // Keep the batch pending; measure once the page is back.
      runWhenLayoutLive(() => {
        sharedRefreshPending = false
        flushRefreshWaiters()
      })
      return
    }
    sharedRefreshPending = false
    flushRefreshWaiters()
  })
  state.raf = sharedRefreshRaf
}

export function cancelScheduledScrollTriggerRefresh(
  state: ScrollTriggerRefreshState,
): void {
  state.pending = false
  state.raf = 0
  for (let i = refreshWaiters.length - 1; i >= 0; i -= 1) {
    if (refreshWaiters[i]?.state === state) refreshWaiters.splice(i, 1)
  }
  if (refreshWaiters.length === 0 && sharedRefreshRaf) {
    window.cancelAnimationFrame(sharedRefreshRaf)
    sharedRefreshRaf = 0
    sharedRefreshPending = false
  }
}
