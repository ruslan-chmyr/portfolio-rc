import reactUrl from '../../about/assets/react.svg'
import nextjsUrl from '../../about/assets/nextjs.svg'
import typescriptUrl from '../../about/assets/typescript.svg'
import { skillsContent, type SkillCopy } from '../../../content'
import { composeSkillCopy, selectSkillBoards } from '../../../content/profile/composeContent'
import {
  MACROPAD_CELLS,
  countOccupiedCells,
  placeSkillsOnMacropad,
} from './keyboardLayout'
import {
  KNOWN_SKILL_BOARD_CATEGORIES,
  SKILL_CATALOG,
  type SkillBoardCategory,
  type SkillCatalogEntry,
  type SkillGroup,
  type SkillIconId,
  type SkillId,
} from './skillCatalog'

export {
  KNOWN_SKILL_BOARD_CATEGORIES,
  type SkillBoardCategory,
  type SkillCatalogEntry,
  type SkillGroup,
  type SkillId,
}

/**
 * Single source of truth for a skill on a board. Array order within a board
 * drives row-aware macropad placement (respecting `keySpan`).
 */
export type SkillDefinition = SkillCopy &
  Omit<SkillCatalogEntry, 'icon'> & {
    id: SkillId
    /** Local SVG URL for keycap + inspection (brand marks only). */
    icon?: string
  }

const SKILL_ICON_URLS: Record<SkillIconId, string> = {
  typescript: typescriptUrl,
  react: reactUrl,
  nextjs: nextjsUrl,
}

export type SkillBoardCategoryConfig = {
  id: SkillBoardCategory
  label: string
  enabled: boolean
  soonLabel?: string
}

/** Boards shown by this build, in segmented-control order. */
export const SKILL_BOARD_CATEGORIES: readonly SkillBoardCategory[] = selectSkillBoards(
  skillsContent.categories.boards,
  KNOWN_SKILL_BOARD_CATEGORIES,
)

/** Selector metadata for the active skill boards, in display order. */
export const SKILL_BOARD_CATEGORY_CONFIG: Partial<
  Record<SkillBoardCategory, SkillBoardCategoryConfig>
> = Object.fromEntries(
  SKILL_BOARD_CATEGORIES.map((id) => [
    id,
    { id, label: skillsContent.categories.boards[id]!.label, enabled: true },
  ]),
)

export const DEFAULT_SKILL_BOARD_CATEGORY: SkillBoardCategory = SKILL_BOARD_CATEGORIES[0]!

/**
 * Catalog entry + the board's copy. The copy rules live in `composeSkillCopy`,
 * shared with the build-time semantic fallback.
 */
function withSkillCopy(board: SkillBoardCategory, entry: SkillCatalogEntry): SkillDefinition {
  const { icon, ...visual } = entry
  return {
    ...visual,
    id: entry.id as SkillId,
    ...(icon ? { icon: SKILL_ICON_URLS[icon] } : {}),
    ...composeSkillCopy(entry.id, board, skillsContent.items),
  }
}

/** Skill definitions per active board. Inactive boards are not built. */
export const skills: Partial<Record<SkillBoardCategory, readonly SkillDefinition[]>> =
  Object.fromEntries(
    SKILL_BOARD_CATEGORIES.map((board) => [
      board,
      SKILL_CATALOG[board].map((entry) => withSkillCopy(board, entry)),
    ]),
  )

/**
 * Flat lookup of the active boards, derived from the catalog, in board then
 * key order. A skill shown on several boards keeps its first board's
 * definition; pass a board to `getSkill` for that board's own definition.
 */
export const SKILLS: Partial<Record<SkillId, SkillDefinition>> = {}
for (const board of SKILL_BOARD_CATEGORIES) {
  for (const skill of skills[board] ?? []) SKILLS[skill.id] ??= skill
}

export const SKILL_LIST: SkillDefinition[] = Object.values(SKILLS)

/**
 * A skill's definition.
 * - With `board`: only that board's definition (its copy and visuals), or
 *   `undefined` when the board is inactive or does not show the skill.
 * - Without: the first active board's definition, or `undefined`.
 */
export function getSkill(id: SkillId, board?: SkillBoardCategory): SkillDefinition | undefined {
  if (board) return skills[board]?.find((skill) => skill.id === id)
  return SKILLS[id]
}

export function getSkillsForBoard(board: SkillBoardCategory): readonly SkillDefinition[] {
  return skills[board] ?? []
}

/** Resolved physical keycaps for a board — derived from catalog order + keySpan. */
export function getBoardKeyLayout(board: SkillBoardCategory) {
  return placeSkillsOnMacropad(getSkillsForBoard(board))
}

export function getSkillMapCoverage(board: SkillBoardCategory) {
  const boardSkills = getSkillsForBoard(board)
  const ids = boardSkills.map((skill) => skill.id)
  const unique = new Set(ids)
  const placed = placeSkillsOnMacropad(boardSkills)
  const occupied = countOccupiedCells(placed)
  const overflow = occupied > MACROPAD_CELLS
  const underfilled = boardSkills.length > 0 && occupied < MACROPAD_CELLS

  return {
    mappedCount: boardSkills.length,
    uniqueCount: unique.size,
    expectedCount: boardSkills.length,
    placedCount: placed.length,
    occupiedCells: occupied,
    keyCapacity: MACROPAD_CELLS,
    overflow,
    underfilled,
    duplicates: ids.length !== unique.size,
    complete:
      !overflow &&
      !underfilled &&
      ids.length === unique.size &&
      placed.length === boardSkills.length &&
      occupied === MACROPAD_CELLS,
  }
}

export function isSkillBoardCategoryEnabled(board: SkillBoardCategory): boolean {
  return SKILL_BOARD_CATEGORY_CONFIG[board]?.enabled ?? false
}

export function canSelectSkillBoardCategory(board: SkillBoardCategory): boolean {
  return isSkillBoardCategoryEnabled(board)
}

/** Unused group labels are allowed; a board's groups must all be labelled. */
export function skillGroupLabel(group: SkillGroup): string {
  return skillsContent.groups[group] ?? group
}
