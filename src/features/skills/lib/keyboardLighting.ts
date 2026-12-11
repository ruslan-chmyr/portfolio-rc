import type { PortfolioSurfaceTone } from '../../../shared/theme'

export type KeyboardLightingPreset = {
  ambient: number
  key: { color: string; intensity: number }
  fill: { color: string; intensity: number }
  rim: { color: string; intensity: number }
  hemisphere: { sky: string; ground: string; intensity: number }
  contactShadow: { color: string; opacity: number }
}

/**
 * Studio lighting for the 3D keyboard per portfolio surface. Keycap and
 * chassis materials are untouched — only lights and the floor shadow adapt.
 * - dark: navy studio with a cyan rim (original look).
 * - light: neutral white key light, cool-grey bounce, soft blue rim and a
 *   lighter, cooler contact shadow so the black chassis sits on a white floor.
 */
export const KEYBOARD_LIGHTING: Record<PortfolioSurfaceTone, KeyboardLightingPreset> = {
  dark: {
    ambient: 0.62,
    key: { color: '#e8f7ff', intensity: 1.45 },
    fill: { color: '#9eb6ff', intensity: 0.42 },
    rim: { color: '#5ee7ff', intensity: 0.55 },
    hemisphere: { sky: '#d7ecff', ground: '#0a0d14', intensity: 0.48 },
    contactShadow: { color: '#000000', opacity: 0.4 },
  },
  light: {
    ambient: 0.74,
    key: { color: '#ffffff', intensity: 1.4 },
    fill: { color: '#c3d0e8', intensity: 0.46 },
    rim: { color: '#8fb4ff', intensity: 0.3 },
    hemisphere: { sky: '#ffffff', ground: '#c9d1de', intensity: 0.56 },
    contactShadow: { color: '#1b2433', opacity: 0.3 },
  },
}

export function keyboardLightingFor(tone: PortfolioSurfaceTone): KeyboardLightingPreset {
  return KEYBOARD_LIGHTING[tone]
}
