/*
 * Self-contained data (no imports): the build-time semantic fallback
 * (`config/portfolioProfilePlugin.ts`, node tsconfig) reads the same boards as
 * the keyboard. Icons are referenced by key and resolved in `skillsConfig.ts`.
 */

/**
 * Every skill board the keyboard knows, in canonical order. Which boards a
 * build shows, and in what order, is profile copy: the keys of
 * `skills.json` `categories.boards` (see `skillsConfig.ts`).
 */
export const KNOWN_SKILL_BOARD_CATEGORIES = ['fe', 'be', 'ai'] as const

export type SkillBoardCategory = (typeof KNOWN_SKILL_BOARD_CATEGORIES)[number]

export type SkillGroup =
  | 'core'
  | 'state-data'
  | 'architecture'
  | 'performance'
  | 'testing'
  | 'tooling-ui'
  | 'runtime'
  | 'database'
  | 'api-security'
  | 'infrastructure'
  | 'automation'
  | 'llm'
  | 'data'
  | 'ai-dev'
  | 'integrations'

/** Brand marks available as keycap icons (resolved to asset URLs in `skillsConfig.ts`). */
export type SkillIconId = 'typescript' | 'react' | 'nextjs'

/** Non-text key definition: visuals, width and grouping. Copy comes from content by id. */
export type SkillCatalogEntry = {
  id: string
  /**
   * Optional brand mark for keycap + inspection. When set, keycaps render
   * the icon instead of `shortLabel`. Omit for abstract skills — do not
   * invent unofficial marks.
   */
  icon?: SkillIconId
  /** Keycap face accent. */
  color?: string
  /** Legend / icon tint. Defaults to white when omitted. */
  legend?: string
  /**
   * Physical width in grid cells. Defaults to 1.
   * Span 2 occupies two adjacent columns in the same row.
   */
  keySpan?: 1 | 2
  group: SkillGroup
}

/**
 * Central skills catalog (presentation + layout), free of content imports so
 * every profile's copy can be checked against it. Order within each array =
 * physical key order. An id may appear on several boards (one technology,
 * one id); display copy lives in the profile's `skills.json`, keyed by id,
 * with optional per-board overrides. Do not maintain a parallel key→skill map.
 */
export const SKILL_CATALOG = {

  fe: [
    {
      id: 'typescript',
      icon: 'typescript',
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
      icon: 'react',
      color: '#20232A',
      legend: '#61DAFB',
      group: 'core',
    },
    {
      id: 'nextjs',
      icon: 'nextjs',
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
  be: [
    // Muted emerald / teal, dark forest and graphite. 19 keys, one double-width,
    // fill four complete rows (20 cells). Shared ids (typescript, rest-apis,
    // cicd) keep their identity; board-specific copy comes from skills.json.
    {
      id: 'nodejs',
      color: '#2E6E55',
      legend: '#E8F5EE',
      group: 'runtime',
    },
    {
      id: 'nestjs',
      color: '#1F4436',
      legend: '#CDEBDD',
      group: 'runtime',
    },
    {
      id: 'express',
      color: '#2C3230',
      legend: '#BFE3D3',
      group: 'runtime',
    },
    {
      id: 'typescript',
      icon: 'typescript',
      color: '#3178C6',
      legend: '#FFFFFF',
      group: 'runtime',
    },
    {
      id: 'postgresql',
      color: '#2F6170',
      legend: '#E6F2F5',
      group: 'database',
    },
    {
      id: 'sql',
      color: '#24443A',
      legend: '#CDEBDD',
      group: 'database',
    },
    {
      id: 'prisma',
      color: '#2B3134',
      legend: '#E9EEF0',
      group: 'database',
    },
    {
      id: 'redis',
      color: '#8C4A3E',
      legend: '#FBEDE9',
      group: 'database',
    },
    {
      id: 'rest-apis',
      color: '#2C6E64',
      legend: '#FFFFFF',
      group: 'api-security',
    },
    {
      id: 'graphql',
      color: '#5E4466',
      legend: '#F3E8F6',
      group: 'api-security',
    },
    {
      id: 'jwt',
      color: '#1B382E',
      legend: '#9ED9BD',
      group: 'api-security',
    },
    {
      id: 'oauth',
      color: '#2A5A52',
      legend: '#E6F4F1',
      group: 'api-security',
    },
    {
      id: 'validation',
      color: '#3A4240',
      legend: '#DDE7E3',
      group: 'api-security',
    },
    {
      id: 'docker',
      color: '#285C72',
      legend: '#E6F1F6',
      group: 'infrastructure',
    },
    {
      id: 'cicd',
      color: '#37474F',
      legend: '#ECEFF1',
      group: 'infrastructure',
    },
    {
      id: 'backend-testing',
      color: '#45553C',
      legend: '#EEF3E8',
      group: 'infrastructure',
    },
    {
      id: 'queues',
      color: '#26584A',
      legend: '#E3F3EC',
      group: 'infrastructure',
    },
    {
      id: 'logging',
      color: '#2E3433',
      legend: '#A9D6C3',
      group: 'infrastructure',
    },
    {
      id: 'backend-system-design',
      color: '#1D4A40',
      legend: '#E6F4EE',
      keySpan: 2,
      group: 'infrastructure',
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

export type SkillId = (typeof SKILL_CATALOG)[SkillBoardCategory][number]['id']
