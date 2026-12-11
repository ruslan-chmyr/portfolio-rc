import { skillsContent, type SkillCopy } from '../../../content'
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
export type SkillDefinition = SkillCopy & SkillCatalogEntry & { id: SkillId }

export type SkillBoardCategoryConfig = {
  id: SkillBoardCategory
  label: string
  enabled: boolean
  soonLabel?: string
}

const isKnownBoard = (value: string): value is SkillBoardCategory =>
  (KNOWN_SKILL_BOARD_CATEGORIES as readonly string[]).includes(value)

/**
 * The active profile's boards, in display order: the keys of `skills.json`
 * `categories.boards` (e.g. FE / AI, or FE / BE / AI).
 */
function resolveActiveBoards(): readonly SkillBoardCategory[] {
  const keys = Object.keys(skillsContent.categories.boards)
  const unknown = keys.filter((key) => !isKnownBoard(key))
  if (unknown.length > 0 || keys.length === 0) {
    throw new Error(
      `skills.json categories.boards must list known boards (${KNOWN_SKILL_BOARD_CATEGORIES.join(', ')}); got: ${keys.join(', ') || 'none'}.`,
    )
  }
  return keys as SkillBoardCategory[]
}

/** Boards shown by this build, in segmented-control order. */
export const SKILL_BOARD_CATEGORIES: readonly SkillBoardCategory[] = resolveActiveBoards()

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

/** Catalog entry + profile copy, with the board's own copy overrides applied. */
function withSkillCopy(board: SkillBoardCategory, entry: SkillCatalogEntry): SkillDefinition {
  const id = entry.id as SkillId
  const copy = skillsContent.items[id]
  if (!copy) {
    throw new Error(`skills.json has no copy for skill "${id}" on board "${board}".`)
  }
  const { boards: boardCopy, ...base } = copy
  return { ...entry, id, ...base, ...boardCopy?.[board] }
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
 * Flat lookup of the active boards, derived from the catalog. A skill shown on
 * several boards resolves to its first board's definition (shared copy);
 * pass a board to `getSkill` for board-specific copy.
 */
export const SKILLS: Partial<Record<SkillId, SkillDefinition>> = Object.fromEntries(
  SKILL_BOARD_CATEGORIES.flatMap((board) => skills[board] ?? [])
    .reverse()
    .map((skill) => [skill.id, skill]),
)

export const SKILL_LIST: SkillDefinition[] = Object.values(SKILLS)

/**
 * A skill on the active boards, or `undefined` when no active board shows it.
 * With `board`, returns that board's definition (its copy overrides), falling
 * back to the shared definition.
 */
export function getSkill(id: SkillId, board?: SkillBoardCategory): SkillDefinition | undefined {
  const onBoard = board ? skills[board]?.find((skill) => skill.id === id) : undefined
  return onBoard ?? SKILLS[id]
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
