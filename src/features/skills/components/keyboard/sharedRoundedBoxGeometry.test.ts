import { describe, expect, it } from 'vitest'
import { getRoundedBoxGeometry, roundedBoxGeometryCacheSize } from './sharedRoundedBoxGeometry'

describe('getRoundedBoxGeometry', () => {
  it('builds one geometry per keycap size and reuses it', () => {
    const before = roundedBoxGeometryCacheSize()
    const a = getRoundedBoxGeometry(0.92, 0.36, 0.9, 0.1)
    const b = getRoundedBoxGeometry(0.92, 0.36, 0.9, 0.1)
    const wide = getRoundedBoxGeometry(1.84, 0.36, 0.9, 0.12)
    expect(a).toBe(b)
    expect(wide).not.toBe(a)
    expect(roundedBoxGeometryCacheSize()).toBe(before + 2)
  })

  it('matches the requested box (centred, rounded, with normals)', () => {
    const geometry = getRoundedBoxGeometry(1.2, 0.4, 0.8, 0.1)
    geometry.computeBoundingBox()
    const box = geometry.boundingBox!
    expect(box.max.x - box.min.x).toBeCloseTo(1.2, 3)
    expect(box.max.y - box.min.y).toBeCloseTo(0.4, 3)
    expect(box.max.z - box.min.z).toBeCloseTo(0.8, 3)
    expect(box.min.x + box.max.x).toBeCloseTo(0, 5)
    expect(geometry.getAttribute('normal').count).toBe(geometry.getAttribute('position').count)
  })
})
