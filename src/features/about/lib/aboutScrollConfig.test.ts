import { describe, expect, it } from 'vitest'
import {
  ABOUT_FINAL_WORD_EMPHASIS,
  ABOUT_SCROLL,
  aboutFinalWordScaleAt,
  isRevealGlideOvershot,
  shouldSnapReveal,
} from './aboutScrollConfig'

describe('aboutFinalWordScaleAt', () => {
  it('applies per-word emphasis to the shared settle scale (SENIOR, FRONTEND, ENGINEER)', () => {
    expect(aboutFinalWordScaleAt(0, 0.6)).toBeCloseTo(0.6 * ABOUT_FINAL_WORD_EMPHASIS[0])
    expect(aboutFinalWordScaleAt(1, 0.6)).toBeCloseTo(0.6 * ABOUT_FINAL_WORD_EMPHASIS[1])
    expect(aboutFinalWordScaleAt(2, 0.6)).toBeCloseTo(0.6 * ABOUT_FINAL_WORD_EMPHASIS[2])
  })

  it('keeps ENGINEER the most emphasised and every word subtly larger', () => {
    const [senior, frontend, engineer] = ABOUT_FINAL_WORD_EMPHASIS
    expect(engineer).toBeGreaterThan(senior)
    expect(senior).toBeGreaterThan(frontend)
    for (const e of ABOUT_FINAL_WORD_EMPHASIS) expect(e).toBeLessThanOrEqual(1.1)
  })

  it('falls back to the shared scale for unknown indices', () => {
    expect(aboutFinalWordScaleAt(9, 0.52)).toBe(0.52)
  })
})

describe('shouldSnapReveal', () => {
  const base = { from: 0.2, to: 0.38, reducedMotion: false }

  it('glides a wheel-notch step inside the reveal', () => {
    expect(shouldSnapReveal(base)).toBe(false)
    expect(ABOUT_SCROLL.revealSmoothing).toBeGreaterThanOrEqual(0.15)
    expect(ABOUT_SCROLL.revealSmoothing).toBeLessThanOrEqual(0.2)
  })

  it('snaps on jumps, under reduced motion and when unrendered', () => {
    expect(shouldSnapReveal({ ...base, to: base.from + ABOUT_SCROLL.revealSnapDelta + 0.01 })).toBe(true)
    expect(shouldSnapReveal({ ...base, reducedMotion: true })).toBe(true)
    expect(shouldSnapReveal({ ...base, from: null })).toBe(true)
  })
})

describe('isRevealGlideOvershot', () => {
  const at = (scroll: number) => isRevealGlideOvershot({ scroll, start: 1000, end: 1500, viewportHeight: 800 })

  it('lets the glide trail briefly past either end of the reveal', () => {
    expect(at(1250)).toBe(false)
    expect(at(1500 + 800 * ABOUT_SCROLL.revealGlideOvershootViewport)).toBe(false)
    expect(at(1000 - 800 * ABOUT_SCROLL.revealGlideOvershootViewport)).toBe(false)
  })

  it('lands once scroll is well past it (later pins are ≥ 1 viewport away)', () => {
    expect(at(1500 + 800 * ABOUT_SCROLL.revealGlideOvershootViewport + 1)).toBe(true)
    expect(at(1000 - 800 * ABOUT_SCROLL.revealGlideOvershootViewport - 1)).toBe(true)
    expect(ABOUT_SCROLL.revealGlideOvershootViewport).toBeLessThan(1)
  })
})
