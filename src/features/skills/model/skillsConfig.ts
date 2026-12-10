import reactUrl from '../../about/assets/react.svg'
import nextjsUrl from '../../about/assets/nextjs.svg'
import typescriptUrl from '../../about/assets/typescript.svg'
import { skillsContent, type SkillCopy } from '../../../content'
import {
  MACROPAD_CELLS,
  countOccupiedCells,
  placeSkillsOnMacropad,
  type KeySpan,
} from './keyboardLayout'

export const SKILL_BOARD_CATEGORIES = ['fe', 'ai'] as const

export type SkillBoardCategory = (typeof SKILL_BOARD_CATEGORIES)[number]

export type SkillGroup =
  | 'core'
  | 'state-data'
  | 'architecture'
  | 'performance'
  | 'testing'
  | 'tooling-ui'
  | 'automation'
  | 'llm'
  | 'data'
  | 'ai-dev'
  | 'integrations'

/**
 * Single source of truth for a skill. Array order within a board
 * drives row-aware macropad placement (respecting `keySpan`).
 */
export type SkillDefinition = SkillCopy & {
  id: string
  /**
   * Optional local SVG (or other image) URL for keycap + inspection.
   * When set, keycaps render the icon instead of `shortLabel`.
   * Omit for abstract skills — do not invent unofficial marks.
   */
  icon?: string
  /** Keycap face accent. */
  color?: string
  /** Legend / icon tint. Defaults to white when omitted. */
  legend?: string
  /**
   * Physical width in grid cells. Defaults to 1.
   * Span 2 occupies two adjacent columns in the same row.
   */
  keySpan?: KeySpan
  group: SkillGroup
}

/** Non-text catalog fields; copy is merged in from content by id. */
type SkillCatalogEntry = Omit<SkillDefinition, keyof SkillCopy>

export type SkillBoardCategoryConfig = {
  id: SkillBoardCategory
  label: string
  enabled: boolean
  soonLabel?: string
}

/** Selector metadata for the active skill boards. */
export const SKILL_BOARD_CATEGORY_CONFIG: Record<SkillBoardCategory, SkillBoardCategoryConfig> =
  {
    fe: { id: 'fe', label: skillsContent.categories.boards.fe.label, enabled: true },
    ai: { id: 'ai', label: skillsContent.categories.boards.ai.label, enabled: true },
  }

export const DEFAULT_SKILL_BOARD_CATEGORY: SkillBoardCategory = 'fe'

/**
 * Central skills catalog (presentation + layout). Order within each array =
 * physical key order. Display copy (name, keycap legend, description) lives in
 * src/content/en/skills.json, keyed by skill id.
 * Do not maintain a parallel hardcoded key→skill map.
 */
const SKILL_CATALOG = {
  fe: [
    {
      id: 'typescript',
      icon: typescriptUrl,
      color: '#3178C6',
      legend: '#FFFFFF',
      group: 'core',
    },
    {
      id: 'javascript',
      color: '#F7DF1E',
      legend: '#111111',
      group: 'core',
    },
    {
      id: 'react',
      icon: reactUrl,
      color: '#20232A',
      legend: '#61DAFB',
      group: 'core',
    },
    {
      id: 'nextjs',
      icon: nextjsUrl,
      color: '#111111',
      legend: '#FFFFFF',
      group: 'core',
    },
    {
      id: 'redux-toolkit',
      color: '#764ABC',
      legend: '#FFFFFF',
      group: 'state-data',
    },
    {
      id: 'rtk-query',
      color: '#5A3A9E',
      legend: '#FFFFFF',
      group: 'state-data',
    },
    {
      id: 'rest-apis',
      color: '#2F6FED',
      legend: '#FFFFFF',
      group: 'state-data',
    },
    {
      id: 'websockets',
      color: '#0E8F7E',
      legend: '#FFFFFF',
      group: 'state-data',
    },
    {
      id: 'system-design',
      color: '#3D4450',
      legend: '#F2F4F7',
      group: 'architecture',
    },
    {
      id: 'micro-frontends',
      color: '#455A64',
      legend: '#FFFFFF',
      group: 'architecture',
    },
    {
      id: 'module-federation',
      color: '#546E7A',
      legend: '#FFFFFF',
      group: 'architecture',
    },
    {
      id: 'nx-monorepos',
      color: '#143055',
      legend: '#7BD3FF',
      group: 'architecture',
    },
    {
      id: 'performance-optimization',
      color: '#E65100',
      legend: '#FFFFFF',
      group: 'performance',
    },
    {
      id: 'virtualization',
      color: '#00695C',
      legend: '#FFFFFF',
      keySpan: 2,
      group: 'performance',
    },
    {
      id: 'jest',
      color: '#99425B',
      legend: '#FFFFFF',
      group: 'testing',
    },
    {
      id: 'vite',
      color: '#646CFF',
      legend: '#FFFFFF',
      group: 'tooling-ui',
    },
    {
      id: 'cicd',
      color: '#37474F',
      legend: '#ECEFF1',
      group: 'tooling-ui',
    },
    {
      id: 'material-ui',
      color: '#007FFF',
      legend: '#FFFFFF',
      group: 'tooling-ui',
    },
    {
      id: 'react-testing-library',
      color: '#CB4645',
      legend: '#FFFFFF',
      group: 'testing',
    },
  ],
  ai: [
    // AI packing note: `llm-apis` sits before `api-integrations` so five
    // double-width keys fill four complete rows (20 cells) without overflow.
    {
      id: 'n8n',
      color: '#EA4B71',
      legend: '#FFFFFF',
      group: 'automation',
    },
    {
      id: 'workflow-automation',
      color: '#5C6BC0',
      legend: '#FFFFFF',
      keySpan: 2,
      group: 'automation',
    },
    {
      id: 'webhooks',
      color: '#00897B',
      legend: '#FFFFFF',
      group: 'automation',
    },
    {
      id: 'llm-apis',
      color: '#6A1B9A',
      legend: '#FFFFFF',
      group: 'llm',
    },
    {
      id: 'api-integrations',
      color: '#1565C0',
      legend: '#FFFFFF',
      keySpan: 2,
      group: 'automation',
    },
    {
      id: 'prompt-engineering',
      color: '#8E24AA',
      legend: '#FFFFFF',
      keySpan: 2,
      group: 'llm',
    },
    {
      id: 'ai-agents',
      color: '#4527A0',
      legend: '#FFFFFF',
      group: 'llm',
    },
    {
      id: 'data-extraction',
      color: '#0277BD',
      legend: '#FFFFFF',
      keySpan: 2,
      group: 'data',
    },
    {
      id: 'data-enrichment',
      color: '#0288D1',
      legend: '#FFFFFF',
      keySpan: 2,
      group: 'data',
    },
    {
      id: 'cursor',
      color: '#1A1A1A',
      legend: '#F5F5F5',
      group: 'ai-dev',
    },
    {
      id: 'claude-code',
      color: '#D97757',
      legend: '#1A120E',
      group: 'ai-dev',
    },
    {
      id: 'github-copilot',
      color: '#24292F',
      legend: '#FFFFFF',
      group: 'ai-dev',
    },
    {
      id: 'github-integration',
      color: '#2B3137',
      legend: '#FFFFFF',
      group: 'integrations',
    },
    {
      id: 'jira-integration',
      color: '#0052CC',
      legend: '#FFFFFF',
      group: 'integrations',
    },
    {
      id: 'mcp',
      color: '#111827',
      legend: '#A5B4FC',
      group: 'ai-dev',
    },
  ],
} as const satisfies Record<SkillBoardCategory, readonly SkillCatalogEntry[]>

export type SkillId =
  | (typeof SKILL_CATALOG)['fe'][number]['id']
  | (typeof SKILL_CATALOG)['ai'][number]['id']

function withSkillCopy(entry: SkillCatalogEntry & { id: SkillId }): SkillDefinition {
  return { ...entry, ...skillsContent.items[entry.id] }
}

export const skills: Record<SkillBoardCategory, readonly SkillDefinition[]> = {
  fe: SKILL_CATALOG.fe.map(withSkillCopy),
  ai: SKILL_CATALOG.ai.map(withSkillCopy),
}

/** Flat lookup derived from the catalog — never a second source of skill data. */
export const SKILLS: Record<SkillId, SkillDefinition> = Object.fromEntries(
  [...skills.fe, ...skills.ai].map((skill) => [skill.id, skill]),
) as Record<SkillId, SkillDefinition>

export const SKILL_LIST: SkillDefinition[] = Object.values(SKILLS)

export function getSkill(id: SkillId): SkillDefinition {
  return SKILLS[id]
}

export function getSkillsForBoard(board: SkillBoardCategory): readonly SkillDefinition[] {
  return skills[board]
}

/** Resolved physical keycaps for a board — derived from catalog order + keySpan. */
export function getBoardKeyLayout(board: SkillBoardCategory) {
  return placeSkillsOnMacropad(skills[board])
}

export function getSkillMapCoverage(board: SkillBoardCategory) {
  const boardSkills = skills[board]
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
  return SKILL_BOARD_CATEGORY_CONFIG[board].enabled
}

export function canSelectSkillBoardCategory(board: SkillBoardCategory): boolean {
  return isSkillBoardCategoryEnabled(board)
}
