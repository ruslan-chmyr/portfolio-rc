import { describe, expect, it } from 'vitest'
import { ABOUT_FINAL_WORD_EMPHASIS, aboutFinalWordScaleAt } from './aboutScrollConfig'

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
