import { describe, expect, it } from 'vitest'
import { resolveSkillsKeyboardMode } from './skillsKeyboardMode'

const base = { webgl: true, status: 'ready' as const, hasComponent: true, canvasFailed: false }

describe('resolveSkillsKeyboardMode', () => {
  it('mounts the 3D board once the module is ready', () => {
    expect(resolveSkillsKeyboardMode(base)).toBe('webgl')
    expect(resolveSkillsKeyboardMode({ ...base, status: 'loading', hasComponent: false })).toBe('loading')
    expect(resolveSkillsKeyboardMode({ ...base, status: 'idle', hasComponent: false })).toBe('pending')
  })

  it('uses the permanent 2D layout without WebGL', () => {
    expect(resolveSkillsKeyboardMode({ ...base, webgl: false })).toBe('fallback')
  })

  it('switches to the permanent 2D layout when the board fails at runtime', () => {
    expect(resolveSkillsKeyboardMode({ ...base, status: 'error', hasComponent: false })).toBe('error')
    expect(resolveSkillsKeyboardMode({ ...base, canvasFailed: true })).toBe('error')
  })
})
