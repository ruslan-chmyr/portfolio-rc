// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SKILL_BOARD_CATEGORIES, type SkillBoardCategory } from '../model/skillsConfig'
import { SkillCategorySelector } from './SkillCategorySelector'

function fireGroupKey(group: Element, key: string) {
  act(() => {
    group.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    )
  })
}

describe('SkillCategorySelector', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    container = document.createElement('div')
    document.body.append(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => {
      root.unmount()
    })
    container.remove()
  })

  it('moves DOM focus with arrows / Home / End and updates aria-pressed on rerender', () => {
    const boards = SKILL_BOARD_CATEGORIES
    const last = boards.length - 1
    const onSelect = vi.fn()
    const render = (activeCategory: SkillBoardCategory) =>
      act(() => {
        root.render(createElement(SkillCategorySelector, { activeCategory, onSelect }))
      })
    render(boards[0]!)

    const group = container.querySelector('[role="group"]')!
    const buttons = () => container.querySelectorAll<HTMLButtonElement>('button')
    expect(buttons()).toHaveLength(boards.length)
    expect([...buttons()].map((b) => b.getAttribute('aria-pressed'))).toEqual(
      boards.map((_, i) => String(i === 0)),
    )

    act(() => {
      buttons()[0]?.focus()
    })
    expect(document.activeElement).toBe(buttons()[0])

    fireGroupKey(group, 'ArrowRight')
    expect(onSelect).toHaveBeenLastCalledWith(boards[1])
    expect(document.activeElement).toBe(buttons()[1])
    expect(document.activeElement).not.toBe(document.body)

    render(boards[1]!)
    expect(buttons()[0]?.getAttribute('aria-pressed')).toBe('false')
    expect(buttons()[1]?.getAttribute('aria-pressed')).toBe('true')

    fireGroupKey(group, 'ArrowLeft')
    expect(onSelect).toHaveBeenLastCalledWith(boards[0])
    expect(document.activeElement).toBe(buttons()[0])

    fireGroupKey(group, 'End')
    expect(document.activeElement).toBe(buttons()[last])

    fireGroupKey(group, 'Home')
    expect(onSelect).toHaveBeenLastCalledWith(boards[0])
    expect(document.activeElement).toBe(buttons()[0])
  })

  it('keeps the active button enabled while locked and does not change category', () => {
    const onSelect = vi.fn()
    act(() => {
      root.render(
        createElement(SkillCategorySelector, {
          activeCategory: 'fe',
          onSelect,
          locked: true,
        }),
      )
    })

    const group = container.querySelector('[role="group"]')!
    const buttons = container.querySelectorAll<HTMLButtonElement>('button')
    expect(buttons[0]?.disabled).toBe(false)
    expect(buttons[1]?.disabled).toBe(true)

    act(() => {
      buttons[0]?.focus()
    })
    fireGroupKey(group, 'ArrowRight')
    expect(onSelect).not.toHaveBeenCalled()
    // Disabled neighbours are skipped; focus stays on the active FE control (not <body>).
    expect(document.activeElement).toBe(buttons[0])
    expect(document.activeElement).not.toBe(document.body)
  })
})
