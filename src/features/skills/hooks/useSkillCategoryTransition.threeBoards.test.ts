// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SkillBoardCategory } from '../model/skillsConfig'
import { useSkillCategoryTransition } from './useSkillCategoryTransition'

// FE / BE / AI boards (Full Stack profile), whatever profile this run uses.
vi.mock('../model/skillsConfig', () => ({
  DEFAULT_SKILL_BOARD_CATEGORY: 'fe',
  canSelectSkillBoardCategory: (board: string) => ['fe', 'be', 'ai'].includes(board),
}))

type HookValue = ReturnType<typeof useSkillCategoryTransition>

describe('useSkillCategoryTransition with FE / BE / AI', () => {
  let root: Root
  const hook: { current: HookValue | null } = { current: null }
  const current = () => hook.current!

  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
    }))
    function Probe() {
      hook.current = useSkillCategoryTransition()
      return null
    }
    act(() => {
      root = createRoot(document.createElement('div'))
      root.render(createElement(Probe))
    })
  })

  afterEach(() => {
    act(() => root.unmount())
    vi.unstubAllGlobals()
  })

  const flipTo = (board: SkillBoardCategory) => {
    act(() => current().selectCategory(board))
    expect(current().activeCategory).toBe(board)
    expect(current().isFlipping).toBe(true)
    act(() => {
      current().handleFlipSwap()
      current().handleFlipComplete()
    })
    expect(current().displayCategory).toBe(board)
    expect(current().isFlipping).toBe(false)
  }

  it('flips in every direction between FE, BE and AI', () => {
    // fe→be, be→ai, ai→fe, fe→ai, ai→be, be→fe
    for (const board of ['be', 'ai', 'fe', 'ai', 'be', 'fe'] as const) flipTo(board)
  })

  it('chases the latest board requested mid-flip (FE → AI, then BE)', () => {
    act(() => current().selectCategory('ai'))
    act(() => current().selectCategory('be'))
    act(() => {
      current().handleFlipSwap()
      current().handleFlipComplete()
    })
    expect(current().displayCategory).toBe('ai')
    expect(current().isFlipping).toBe(true)
    act(() => {
      current().handleFlipSwap()
      current().handleFlipComplete()
    })
    expect(current().displayCategory).toBe('be')
    expect(current().activeCategory).toBe('be')
    expect(current().isFlipping).toBe(false)
  })
})
