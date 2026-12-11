import { describe, expect, it } from 'vitest'
import { KEYBOARD_LIGHTING, keyboardLightingFor } from './keyboardLighting'

describe('keyboardLightingFor', () => {
  it('keeps the original navy studio rig on the dark surface', () => {
    const dark = keyboardLightingFor('dark')
    expect(dark).toBe(KEYBOARD_LIGHTING.dark)
    expect(dark.rim.color).toBe('#5ee7ff')
    expect(dark.contactShadow).toEqual({ color: '#000000', opacity: 0.4 })
  })

  it('softens rim and shadow for the light surface', () => {
    const light = keyboardLightingFor('light')
    expect(light.rim.intensity).toBeLessThan(KEYBOARD_LIGHTING.dark.rim.intensity)
    expect(light.contactShadow.opacity).toBeLessThan(
      KEYBOARD_LIGHTING.dark.contactShadow.opacity,
    )
  })
})
