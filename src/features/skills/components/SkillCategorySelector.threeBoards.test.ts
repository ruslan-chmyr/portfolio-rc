// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SkillBoardCategory } from '../model/skillsConfig'
import { SkillCategorySelector } from './SkillCategorySelector'

// A profile with three boards (as the Full Stack profile defines), independent
// of the profile this test run was built with.
vi.mock('../../../content', () => ({
  skillsContent: {
    categories: {
      groupLabel: 'Skill board category',
      boards: {
        fe: { label: 'FE', ariaLabel: 'Frontend skills board' },
        be: { label: 'BE', ariaLabel: 'Backend skills board' },
        ai: { label: 'AI', ariaLabel: 'AI skills board' },
      },
    },
  },
}))
vi.mock('../model/skillsConfig', () => ({
  SKILL_BOARD_CATEGORIES: ['fe', 'be', 'ai'],
  canSelectSkillBoardCategory: (board: string) => ['fe', 'be', 'ai'].includes(board),
}))

const BOARDS: SkillBoardCategory[] = ['fe', 'be', 'ai']

function key(group: Element, k: string) {
  act(() => {
    group.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }))
  })
}

describe('SkillCategorySelector with FE / BE / AI', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  const render = (activeCategory: SkillBoardCategory, onSelect = vi.fn(), locked = false) => {
    act(() => {
      root.render(createElement(SkillCategorySelector, { activeCategory, onSelect, locked }))
    })
    return onSelect
  }
  const buttons = () => [...container.querySelectorAll<HTMLButtonElement>('button')]

  it('renders BE between FE and AI with accessible labels', () => {
    render('be')
    expect(buttons().map((b) => b.textContent)).toEqual(['FE', 'BE', 'AI'])
    expect(buttons().map((b) => b.getAttribute('aria-label'))).toEqual([
      'Frontend skills board',
      'Backend skills board',
      'AI skills board',
    ])
    expect(buttons().map((b) => b.getAttribute('aria-pressed'))).toEqual(['false', 'true', 'false'])
    expect(buttons()[1]?.className).toContain('skills-category-seg__btn--be')
  })

  it('switches between every pair of boards by click', () => {
    for (const from of BOARDS) {
      for (const to of BOARDS) {
        const onSelect = render(from)
        act(() => buttons()[BOARDS.indexOf(to)]!.click())
        if (from === to) expect(onSelect).not.toHaveBeenCalled()
        else expect(onSelect).toHaveBeenCalledWith(to)
      }
    }
  })

  it('steps one board at a time with arrows and clamps at the ends', () => {
    const group = () => container.querySelector('[role="group"]')!
    let onSelect = render('fe')
    key(group(), 'ArrowRight')
    expect(onSelect).toHaveBeenLastCalledWith('be')
    expect(document.activeElement).toBe(buttons()[1])

    onSelect = render('be')
    key(group(), 'ArrowRight')
    expect(onSelect).toHaveBeenLastCalledWith('ai')

    onSelect = render('ai')
    key(group(), 'ArrowRight')
    expect(onSelect).not.toHaveBeenCalled()
    key(group(), 'ArrowLeft')
    expect(onSelect).toHaveBeenLastCalledWith('be')

    onSelect = render('be')
    key(group(), 'ArrowUp')
    expect(onSelect).toHaveBeenLastCalledWith('fe')
    key(group(), 'End')
    expect(onSelect).toHaveBeenLastCalledWith('ai')
    expect(document.activeElement).toBe(buttons()[2])
  })

  it('locks every inactive board during a flip', () => {
    const onSelect = render('be', vi.fn(), true)
    expect(buttons().map((b) => b.disabled)).toEqual([true, false, true])
    act(() => buttons()[0]!.click())
    expect(onSelect).not.toHaveBeenCalled()
  })
})
