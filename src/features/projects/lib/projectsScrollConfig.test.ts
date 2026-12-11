import { describe, expect, it } from 'vitest'
import {
  PROJECTS_SCROLL,
  isProjectsContentReady,
  isProjectsSceneSettled,
  resolveProjectsAssistTarget,
  projectsBookStageProgress,
  projectsExitDistancePx,
  projectsExitStartsAt,
  projectsNavLandingProgress,
  projectsNavReadyProgress,
  projectsScrubDistancePx,
  projectsTimelineDuration,
  projectsTotalPinDistancePx,
  selectProjectsPresentationMode,
} from './projectsScrollConfig'

describe('selectProjectsPresentationMode', () => {
  it('uses scroll motion on desktop without reduced motion', () => {
    expect(
      selectProjectsPresentationMode({
        isMobile: false,
        prefersReducedMotion: false,
      }),
    ).toBe('scroll')
  })

  it('falls back to static on mobile or reduced motion', () => {
    expect(
      selectProjectsPresentationMode({
        isMobile: true,
        prefersReducedMotion: false,
      }),
    ).toBe('static')
    expect(
      selectProjectsPresentationMode({
        isMobile: false,
        prefersReducedMotion: true,
      }),
    ).toBe('static')
  })
})

describe('projectsScrubDistancePx', () => {
  it('respects the minimum scrub floor', () => {
    expect(projectsScrubDistancePx(400)).toBe(PROJECTS_SCROLL.minScrubPx)
  })

  it('scales with tall viewports', () => {
    expect(projectsScrubDistancePx(1200)).toBe(1200 * PROJECTS_SCROLL.scrubViewportFactor)
  })
})

describe('projects exit distance', () => {
  it('adds an exit flight after the entrance scrub', () => {
    expect(projectsExitDistancePx(400)).toBe(PROJECTS_SCROLL.minExitPx)
    expect(projectsExitDistancePx(1200)).toBe(1200 * PROJECTS_SCROLL.exitViewportFactor)
    expect(projectsTotalPinDistancePx(1200)).toBe(
      projectsScrubDistancePx(1200) + projectsExitDistancePx(1200),
    )
    expect(projectsExitStartsAt()).toBeGreaterThan(PROJECTS_SCROLL.panelSlideDuration)
  })

  it('delays projects nav ownership until the wipe is complete', () => {
    const ready = projectsNavReadyProgress()
    expect(ready).toBeGreaterThan(0.35)
    expect(ready).toBeLessThan(0.6)
    expect(ready).toBeCloseTo(
      PROJECTS_SCROLL.panelSlideDuration / projectsTimelineDuration(),
      5,
    )
  })

  it('lands programmatic navigation inside ownership, before exit', () => {
    const ready = projectsNavReadyProgress()
    const landing = projectsNavLandingProgress()
    const exitStart = projectsExitStartsAt() / projectsTimelineDuration()
    expect(landing).toBeGreaterThan(ready)
    expect(landing).toBeLessThan(exitStart)
  })
})

describe('projects pin-spacer late handoff', () => {
  it('keeps exit tokens oriented left and up', () => {
    expect(PROJECTS_SCROLL.exitXPercent).toBeLessThan(0)
    expect(PROJECTS_SCROLL.exitYPercent).toBeLessThan(0)
  })

  it('enters on the exit vector reversed (one diagonal flight path)', () => {
    expect(PROJECTS_SCROLL.entranceXPercent).toBe(-PROJECTS_SCROLL.exitXPercent)
    expect(PROJECTS_SCROLL.entranceYPercent).toBe(-PROJECTS_SCROLL.exitYPercent)
    // Starts fully below the viewport, so no part of the panel pops in.
    expect(PROJECTS_SCROLL.entranceYPercent).toBeGreaterThanOrEqual(100)
  })

  it('never hides or tints Experience before the panel has nearly arrived', () => {
    expect(PROJECTS_SCROLL.experienceFadeAt).toBeGreaterThanOrEqual(
      PROJECTS_SCROLL.panelSlideDuration,
    )
    expect(PROJECTS_SCROLL.pinBackdropAt).toBeGreaterThanOrEqual(0.85)
  })

  it('keeps the timeline length (no added pause before the exit)', () => {
    expect(projectsExitStartsAt()).toBeCloseTo(1.2, 5)
  })

  it('stages the book mid-flight, before nav ownership', () => {
    const stage = projectsBookStageProgress()
    expect(stage).toBeGreaterThan(0)
    expect(stage).toBeLessThan(projectsNavReadyProgress())
  })
})

describe('isProjectsContentReady', () => {
  it('static layout reveals content near the viewport without staging (empty mobile panel regression)', () => {
    expect(
      isProjectsContentReady({ mode: 'static', staged: false, sectionNear: true }),
    ).toBe(true)
  })

  it('static layout waits until the section is near', () => {
    expect(
      isProjectsContentReady({ mode: 'static', staged: false, sectionNear: false }),
    ).toBe(false)
  })

  it('scroll mode waits for the entrance flight to stage the book', () => {
    expect(
      isProjectsContentReady({ mode: 'scroll', staged: false, sectionNear: true }),
    ).toBe(false)
    expect(
      isProjectsContentReady({ mode: 'scroll', staged: true, sectionNear: false }),
    ).toBe(true)
  })
})

describe('resolveProjectsAssistTarget', () => {
  const anchors = { ready: 0.45, exitStart: 0.55 }
  const at = (progress: number, direction: number) =>
    resolveProjectsAssistTarget({ progress, direction, anchors, thresholdShare: 0.1 })

  it('completes the entrance forward past a small threshold, not before', () => {
    expect(at(0.02, 1)).toBeNull()
    expect(at(0.05, 1)).toBe('settled')
    expect(at(0.4, 1)).toBe('settled')
  })

  it('reverses the entrance back to the Experience frame', () => {
    expect(at(0.44, -1)).toBeNull()
    expect(at(0.4, -1)).toBe('experience')
  })

  it('completes the exit into Contact and reverses it to settled Projects', () => {
    expect(at(0.56, 1)).toBeNull()
    expect(at(0.6, 1)).toBe('contact')
    expect(at(0.99, -1)).toBeNull()
    expect(at(0.9, -1)).toBe('settled')
  })

  it('never assists inside the settled window or outside the pin', () => {
    expect(at(0.5, 1)).toBeNull()
    expect(at(0.5, -1)).toBeNull()
    expect(at(0, 1)).toBeNull()
    expect(at(1, -1)).toBeNull()
    expect(at(0.3, 0)).toBeNull()
  })
})

describe('isProjectsSceneSettled', () => {
  const anchors = { ready: 0.45, exitStart: 0.55 }
  it('requires both scroll and the scrubbed panel inside the rest window', () => {
    expect(isProjectsSceneSettled({ progress: 0.5, rendered: 0.5, anchors })).toBe(true)
    // Scroll arrived, panel still flying in under scrub lag.
    expect(isProjectsSceneSettled({ progress: 0.5, rendered: 0.4, anchors })).toBe(false)
    // Scroll already leaving into the exit.
    expect(isProjectsSceneSettled({ progress: 0.6, rendered: 0.54, anchors })).toBe(false)
  })
})
