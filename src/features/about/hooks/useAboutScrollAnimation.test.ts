import { describe, expect, it } from 'vitest'
import {
  ABOUT_RETURN_PROGRESS,
  ABOUT_SCROLL,
  ABOUT_STORY_SHARE,
  ABOUT_TIMELINE,
  aboutContentRevealStart,
  aboutPinDistances,
  aboutRevealSkillsOffset,
} from '../lib/aboutScrollConfig'

describe('aboutScrollConfig', () => {
  it('defines stable scrub timing and minimum travel', () => {
    expect(ABOUT_SCROLL.minPinPx).toBeGreaterThan(500)
    expect(ABOUT_SCROLL.pinViewportFactor).toBeGreaterThan(1)
    expect(ABOUT_SCROLL.scrub).toBeGreaterThan(0)
  })

  it('keeps timeline phases in order', () => {
    expect(ABOUT_TIMELINE.scaleRevealEnd).toBeLessThan(ABOUT_TIMELINE.introEnd)
    expect(ABOUT_TIMELINE.introEnd).toBe(ABOUT_TIMELINE.splitStart)
    expect(ABOUT_TIMELINE.introEnd).toBeLessThan(ABOUT_TIMELINE.splitEnd)
    expect(aboutContentRevealStart()).toBeGreaterThan(ABOUT_TIMELINE.splitStart)
    expect(aboutContentRevealStart()).toBeLessThan(ABOUT_TIMELINE.splitEnd)
    expect(ABOUT_TIMELINE.settledStart).toBeLessThan(ABOUT_TIMELINE.settledEnd)
    expect(ABOUT_TIMELINE.settledEnd).toBeLessThanOrEqual(ABOUT_TIMELINE.storyEnd)
    expect(ABOUT_TIMELINE.storyEnd).toBeLessThan(1)
  })

  it('keeps the full Skills rise inside a shorter reveal distance', () => {
    expect(ABOUT_SCROLL.revealViewportFactor).toBeLessThan(1)
    for (const viewportHeight of [600, 720, 900, 1440]) {
      const { story, reveal, total } = aboutPinDistances(viewportHeight)
      expect(reveal).toBeLessThan(viewportHeight)
      expect(story / total).toBeCloseTo(ABOUT_STORY_SHARE, 6)
      // Skills overlaps one viewport in flow; flow travel over the reveal plus
      // the starting offset is exactly one viewport, so it starts at the bottom
      // edge and lands at the top as the pin releases.
      expect(reveal + aboutRevealSkillsOffset(viewportHeight, reveal)).toBe(viewportHeight)
    }
    // Never a negative offset (Skills would start above the viewport bottom).
    expect(aboutRevealSkillsOffset(300, 400)).toBe(0)
  })

  it('lands About navigation on the settled frame, before the reveal', () => {
    expect(ABOUT_RETURN_PROGRESS).toBeGreaterThan(0)
    expect(ABOUT_RETURN_PROGRESS).toBeLessThan(ABOUT_STORY_SHARE)
  })
})
