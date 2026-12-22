import { describe, expect, it, vi } from 'vitest'
import {
  createEngagementTimer,
  createScrollDepthTracker,
  createSectionViewTracker,
  ENGAGED_VISIT_MS,
  scrollPercentage,
  SECTION_VIEW_DWELL_MS,
  type Timers,
} from './engagement'

/** Deterministic clock + timers driven by `advance`. */
function fakeTimers() {
  let now = 0
  let seq = 0
  const pending = new Map<number, { at: number; callback: () => void }>()
  const timers: Timers = {
    now: () => now,
    setTimeout: (callback, ms) => {
      seq += 1
      pending.set(seq, { at: now + ms, callback })
      return seq
    },
    clearTimeout: (handle) => void pending.delete(handle as number),
  }
  const advance = (ms: number) => {
    const target = now + ms
    for (;;) {
      const next = [...pending.entries()].sort((a, b) => a[1].at - b[1].at)[0]
      if (!next || next[1].at > target) break
      pending.delete(next[0])
      now = next[1].at
      next[1].callback()
    }
    now = target
  }
  return { timers, advance, pending }
}

const page = (scrollTop: number, scrollHeight = 5_000, viewportHeight = 1_000) => ({
  scrollTop,
  scrollHeight,
  viewportHeight,
})

describe('scroll depth', () => {
  it('measures progress through the whole document, pin spacing included', () => {
    expect(scrollPercentage(page(0))).toBe(0)
    expect(scrollPercentage(page(2_000))).toBe(50)
    // GSAP pin spacers make the document taller: the same position is less deep.
    expect(scrollPercentage(page(2_000, 9_000))).toBe(25)
    expect(scrollPercentage(page(3_998))).toBe(100)
    expect(scrollPercentage(page(0, 800, 1_000))).toBeNull()
  })

  it('reports each milestone once, including several passed in one jump', () => {
    const onMilestone = vi.fn()
    const tracker = createScrollDepthTracker(onMilestone)
    tracker.check(page(1_000))
    tracker.check(page(1_100))
    tracker.check(page(500))
    expect(onMilestone.mock.calls).toEqual([[25]])
    tracker.check(page(4_000)) // e.g. the nav's Contact link
    expect(onMilestone.mock.calls).toEqual([[25], [50], [75], [100]])
    expect(tracker.done).toBe(true)
    tracker.check(page(4_000))
    expect(onMilestone).toHaveBeenCalledTimes(4)
  })

  it('ignores the top of the page and unscrollable layouts (intro, before pins exist)', () => {
    const onMilestone = vi.fn()
    const tracker = createScrollDepthTracker(onMilestone)
    tracker.check(page(0, 1_000, 1_000))
    tracker.check(page(0))
    expect(onMilestone).not.toHaveBeenCalled()
  })
})

describe('engaged visit', () => {
  it('fires once after 30 s of visible time', () => {
    const { timers, advance } = fakeTimers()
    const onEngaged = vi.fn()
    const timer = createEngagementTimer(onEngaged, timers)
    timer.setVisible(true)
    advance(ENGAGED_VISIT_MS - 1)
    expect(onEngaged).not.toHaveBeenCalled()
    advance(1)
    expect(onEngaged).toHaveBeenCalledTimes(1)
    timer.setVisible(false)
    timer.setVisible(true)
    advance(ENGAGED_VISIT_MS * 2)
    expect(onEngaged).toHaveBeenCalledTimes(1)
  })

  it('does not count time while the tab is hidden', () => {
    const { timers, advance } = fakeTimers()
    const onEngaged = vi.fn()
    const timer = createEngagementTimer(onEngaged, timers)
    timer.setVisible(true)
    advance(20_000)
    timer.setVisible(false)
    advance(10 * 60_000)
    expect(onEngaged).not.toHaveBeenCalled()
    expect(timer.visibleMs()).toBe(20_000)
    timer.setVisible(true)
    advance(9_999)
    expect(onEngaged).not.toHaveBeenCalled()
    advance(1)
    expect(onEngaged).toHaveBeenCalledTimes(1)
  })

  it('never starts while the page opens hidden (background tab)', () => {
    const { timers, advance } = fakeTimers()
    const onEngaged = vi.fn()
    const timer = createEngagementTimer(onEngaged, timers)
    timer.setVisible(false)
    advance(ENGAGED_VISIT_MS * 3)
    expect(onEngaged).not.toHaveBeenCalled()
  })

  it('dispose cancels the pending timer', () => {
    const { timers, advance, pending } = fakeTimers()
    const onEngaged = vi.fn()
    const timer = createEngagementTimer(onEngaged, timers)
    timer.setVisible(true)
    timer.dispose()
    expect(pending.size).toBe(0)
    advance(ENGAGED_VISIT_MS)
    expect(onEngaged).not.toHaveBeenCalled()
  })
})

describe('section views', () => {
  it('counts a section after it stays active for the dwell time, once', () => {
    const { timers, advance } = fakeTimers()
    const onView = vi.fn()
    const tracker = createSectionViewTracker<string>(onView, timers)
    tracker.setActive('about')
    advance(SECTION_VIEW_DWELL_MS)
    tracker.setActive('skills')
    advance(SECTION_VIEW_DWELL_MS)
    tracker.setActive('about')
    advance(SECTION_VIEW_DWELL_MS * 5)
    expect(onView.mock.calls).toEqual([['about'], ['skills']])
  })

  it('ignores sections passed through quickly and boundary flicker', () => {
    const { timers, advance } = fakeTimers()
    const onView = vi.fn()
    const tracker = createSectionViewTracker<string>(onView, timers)
    // Nav jump About → Contact flies through the middle sections.
    for (const section of ['skills', 'experience', 'projects']) {
      tracker.setActive(section)
      advance(120)
    }
    // Hovering on a boundary toggles before either settles.
    for (let i = 0; i < 6; i += 1) {
      tracker.setActive(i % 2 ? 'projects' : 'contact')
      advance(300)
    }
    expect(onView).not.toHaveBeenCalled()
    tracker.setActive('contact')
    advance(SECTION_VIEW_DWELL_MS)
    expect(onView.mock.calls).toEqual([['contact']])
  })

  it('does not count while the tab is hidden, and resumes when visible', () => {
    const { timers, advance } = fakeTimers()
    const onView = vi.fn()
    const tracker = createSectionViewTracker<string>(onView, timers)
    tracker.setActive('experience')
    tracker.setVisible(false)
    advance(SECTION_VIEW_DWELL_MS * 10)
    expect(onView).not.toHaveBeenCalled()
    tracker.setVisible(true)
    advance(SECTION_VIEW_DWELL_MS)
    expect(onView.mock.calls).toEqual([['experience']])
  })

  it('a view that was not recorded (no consent yet) may count later', () => {
    const { timers, advance } = fakeTimers()
    const onView = vi.fn().mockReturnValueOnce(false).mockReturnValue(true)
    const tracker = createSectionViewTracker<string>(onView, timers)
    tracker.setActive('about')
    advance(SECTION_VIEW_DWELL_MS)
    tracker.setActive(null)
    tracker.setActive('about')
    advance(SECTION_VIEW_DWELL_MS)
    expect(onView).toHaveBeenCalledTimes(2)
  })
})
