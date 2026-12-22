import { ExtrudeGeometry, Shape } from 'three'
import { toCreasedNormals } from 'three-stdlib'

/**
 * Shared keycap bodies. drei's <RoundedBox> builds (extrudes + creases
 * normals) one geometry per mesh; the board has a few dozen keycaps but only
 * a handful of distinct sizes, and rebuilding them all on mount was a large
 * share of the keyboard's mount long task (which lands during the About
 * scroll). Geometry is identical to drei's RoundedBox defaults
 * (steps 1, bevelSegments 4, creaseAngle 0.4).
 *
 * Meshes using these must not dispose them (`dispose={null}`).
 */
const EPS = 0.00001
const cache = new Map<string, ExtrudeGeometry>()

function createShape(width: number, height: number, radius0: number): Shape {
  const shape = new Shape()
  const radius = radius0 - EPS
  shape.absarc(EPS, EPS, EPS, -Math.PI / 2, -Math.PI, true)
  shape.absarc(EPS, height - radius * 2, EPS, Math.PI, Math.PI / 2, true)
  shape.absarc(width - radius * 2, height - radius * 2, EPS, Math.PI / 2, 0, true)
  shape.absarc(width - radius * 2, EPS, EPS, 0, -Math.PI / 2, true)
  return shape
}

export function getRoundedBoxGeometry(
  width: number,
  height: number,
  depth: number,
  radius: number,
  smoothness = 4,
): ExtrudeGeometry {
  const key = [width, height, depth, radius, smoothness].map((n) => n.toFixed(5)).join(':')
  const cached = cache.get(key)
  if (cached) return cached
  const geometry = new ExtrudeGeometry(createShape(width, height, radius), {
    depth: depth - radius * 2,
    bevelEnabled: true,
    bevelSegments: 4 * 2,
    steps: 1,
    bevelSize: radius - EPS,
    bevelThickness: radius,
    curveSegments: smoothness,
  })
  geometry.center()
  toCreasedNormals(geometry, 0.4)
  cache.set(key, geometry)
  return geometry
}

/** Test hook. */
export function roundedBoxGeometryCacheSize(): number {
  return cache.size
}
