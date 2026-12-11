import {
  getSkill,
  type SkillBoardCategory,
  type SkillDefinition,
  type SkillId,
} from '../model/skillsConfig'

/**
 * Hover/tap engagement always lands on that skill.
 * Clearing idle copy is handled separately when the pointer leaves the keyboard.
 */
export function resolveSkillInspection(
  _current: SkillId | null,
  engaged: SkillId,
): SkillId {
  return engaged
}

/** Alias used by older call sites. */
export function resolveSkillSelection(
  current: SkillId | null,
  engaged: SkillId,
): SkillId {
  return resolveSkillInspection(current, engaged)
}

/** Empty descriptions must not render placeholder copy. */
export function hasSkillDescription(description: string | undefined | null): boolean {
  return Boolean(description && description.trim().length > 0)
}

/**
 * What the inspection panel shows: the selected skill as defined on `board`
 * (its board-specific copy, e.g. TypeScript on BE), or `null` when nothing is
 * selected or Story Focus has made the key non-interactive.
 */
export function resolveInspectedSkill(
  selected: SkillId | null,
  board: SkillBoardCategory,
  relatedSkillIds: ReadonlySet<string> | null,
): SkillDefinition | null {
  if (!selected) return null
  if (relatedSkillIds && !relatedSkillIds.has(selected)) return null
  return getSkill(selected, board) ?? null
}
