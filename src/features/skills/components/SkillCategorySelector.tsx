import { useCallback, useId, useRef, type KeyboardEvent } from 'react'
import { skillsContent } from '../../../content'
import {
  SKILL_BOARD_CATEGORIES,
  canSelectSkillBoardCategory,
  type SkillBoardCategory,
} from '../model/skillsConfig'

const CATEGORY_COPY = skillsContent.categories

type SkillCategorySelectorProps = {
  activeCategory: SkillBoardCategory
  onSelect: (category: SkillBoardCategory) => void
  /**
   * Interaction lock during the 360° flip.
   * Keeps the control focusable so focus is not dropped to <body>.
   */
  locked?: boolean
}

/**
 * Segmented board control — one equal button per profile board in one pill
 * (FE / AI, or FE / BE / AI), in `SKILL_BOARD_CATEGORIES` order.
 */
export function SkillCategorySelector({
  activeCategory,
  onSelect,
  locked = false,
}: SkillCategorySelectorProps) {
  const labelId = useId()
  const groupRef = useRef<HTMLDivElement | null>(null)

  const selectCategory = useCallback(
    (category: SkillBoardCategory) => {
      if (locked) return
      if (!canSelectSkillBoardCategory(category)) return
      if (category !== activeCategory) onSelect(category)
    },
    [activeCategory, locked, onSelect],
  )

  const focusCategoryButton = (category: SkillBoardCategory) => {
    const buttons = groupRef.current?.querySelectorAll<HTMLButtonElement>('button')
    if (!buttons?.length) return
    const target = buttons[SKILL_BOARD_CATEGORIES.indexOf(category)]
    // Disabled segments are not focusable — keep focus on the active control.
    if (!target || target.disabled) return
    target.focus()
  }

  const moveTo = (category: SkillBoardCategory | undefined) => {
    if (!category) return
    selectCategory(category)
    focusCategoryButton(category)
  }

  const onGroupKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = SKILL_BOARD_CATEGORIES.indexOf(activeCategory)
    const last = SKILL_BOARD_CATEGORIES.length - 1
    let target: SkillBoardCategory | undefined
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      target = SKILL_BOARD_CATEGORIES[Math.min(index + 1, last)]
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      target = SKILL_BOARD_CATEGORIES[Math.max(index - 1, 0)]
    } else if (event.key === 'Home') {
      target = SKILL_BOARD_CATEGORIES[0]
    } else if (event.key === 'End') {
      target = SKILL_BOARD_CATEGORIES[last]
    } else {
      return
    }
    event.preventDefault()
    moveTo(target)
  }

  return (
    <div
      ref={groupRef}
      className={[
        'skills-category-seg',
        locked ? 'skills-category-seg--locked' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      role="group"
      aria-labelledby={labelId}
      aria-disabled={locked || undefined}
      onKeyDown={onGroupKeyDown}
    >
      <span id={labelId} className="skills-keyboard-a11y">
        {CATEGORY_COPY.groupLabel}
      </span>
      {SKILL_BOARD_CATEGORIES.map((category) => {
        const active = activeCategory === category
        const copy = CATEGORY_COPY.boards[category]
        return (
          <button
            key={category}
            type="button"
            className={[
              'skills-category-seg__btn',
              active ? 'skills-category-seg__btn--active' : '',
              active ? `skills-category-seg__btn--${category}` : '',
            ]
              .filter(Boolean)
              .join(' ')}
            aria-pressed={active}
            aria-label={copy?.ariaLabel}
            disabled={!canSelectSkillBoardCategory(category) || (locked && !active)}
            onClick={() => selectCategory(category)}
          >
            {copy?.label}
          </button>
        )
      })}
    </div>
  )
}
