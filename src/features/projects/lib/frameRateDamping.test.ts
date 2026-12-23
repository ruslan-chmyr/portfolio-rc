import { describe, expect, it } from 'vitest'
import { frameRateIndependentDamping } from './frameRateDamping'

/** Remaining velocity share after `seconds` at `hz`. */
function remaining(hz: number, seconds: number, base = 0.08) {
  const factor = frameRateIndependentDamping(base, 1 / hz)
  return Math.pow(1 - factor, Math.round(seconds * hz))
}

describe('frameRateIndependentDamping', () => {
  it('is unchanged at 60 Hz', () => {
    expect(frameRateIndependentDamping(0.08, 1 / 60)).toBeCloseTo(0.08, 10)
  })

  it('settles in the same time at 60, 120 and 144 Hz', () => {
    const at60 = remaining(60, 0.5)
    expect(remaining(120, 0.5)).toBeCloseTo(at60, 6)
    expect(remaining(144, 0.5)).toBeCloseTo(at60, 6)
    // A fixed per-frame factor would have settled far further at 144 Hz.
    expect(Math.pow(1 - 0.08, 72)).toBeLessThan(at60 / 5)
  })

  it('clamps long idle gaps so the first frame never snaps', () => {
    expect(frameRateIndependentDamping(0.08, 2)).toBeCloseTo(1 - 0.92 ** 2, 10)
    expect(frameRateIndependentDamping(0.08, 0)).toBe(0.08)
    expect(frameRateIndependentDamping(0.08, Number.NaN)).toBe(0.08)
  })
})
