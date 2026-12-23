// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { describe, expect, it, vi } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

vi.mock('@react-three/fiber', () => ({
  Canvas: () => {
    throw new Error('WebGL context lost during mount')
  },
}))

const { SkillsKeyboardCanvas } = await import('./SkillsKeyboardCanvas')

describe('SkillsKeyboardCanvas runtime failure', () => {
  it('shows the 2D board and reports the failure to the section', () => {
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    const onRuntimeError = vi.fn()
    act(() =>
      root.render(
        createElement(SkillsKeyboardCanvas, {
          enabled: true,
          displayCategory: 'fe',
          selectedSkillId: null,
          relatedSkillIds: null,
          isFlipping: false,
          flipNonce: 0,
          surfaceTone: 'dark',
          onEngageSkill: vi.fn(),
          onClearInspection: vi.fn(),
          onFlipSwap: vi.fn(),
          onFlipComplete: vi.fn(),
          onRuntimeError,
        } as never),
      ),
    )
    expect(host.querySelector('.skills-fallback')).not.toBeNull()
    expect(onRuntimeError).toHaveBeenCalledTimes(1)
    act(() => root.unmount())
    host.remove()
    vi.unstubAllGlobals()
  })
})
