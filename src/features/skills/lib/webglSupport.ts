import { hasHardwareWebGL } from '../../../shared/graphics/webglCapability'

/**
 * Full 3D scenes need GPU-backed WebGL; software-rasterised WebGL (or none)
 * uses the 2D fallback layouts.
 */
export function canUseWebGL(): boolean {
  return hasHardwareWebGL()
}

export function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined') return true
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches
}
