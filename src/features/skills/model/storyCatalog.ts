import type { SkillBoardCategory, SkillId } from './skillCatalog'

export type EngineeringStoryId =
  | 'architecture-reusability'
  | 'performance-engineering'
  | 'configurable-systems'
  | 'api-application-architecture'
  | 'data-modeling-persistence'
  | 'reliable-ai-automation'

export type EngineeringStory = {
  id: EngineeringStoryId
  title: string
  subtitle: string
  /** Board the keyboard flips to when the story opens. */
  category: SkillBoardCategory
  /** Replaceable cover — CSS gradient data URL or image URL. */
  cover: string
  relatedSkillIds: SkillId[]
  challenge?: string
  approach?: string
  outcome?: string
}

/** Non-text story fields; copy is merged in from content by id. */
export type EngineeringStoryCatalogEntry = Omit<
  EngineeringStory,
  'title' | 'subtitle' | 'challenge' | 'approach' | 'outcome'
>

/**
 * Abstract cover art only — number/title/subtitle are baked into the curved card texture.
 * Keep gradients and decorative shapes without story copy in the SVG itself.
 */
function coverGradient(args: {
  from: string
  via: string
  to: string
  accent: string
}): string {
  const { from, via, to, accent } = args
  const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="900" height="1200" viewBox="0 0 900 1200">
  <defs>
    <linearGradient id="g" x1="8%" y1="0%" x2="92%" y2="100%">
      <stop offset="0%" stop-color="${from}"/>
      <stop offset="48%" stop-color="${via}"/>
      <stop offset="100%" stop-color="${to}"/>
    </linearGradient>
    <radialGradient id="glow" cx="28%" cy="18%" r="62%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="sheen" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="0.16"/>
      <stop offset="38%" stop-color="#ffffff" stop-opacity="0"/>
      <stop offset="100%" stop-color="#000000" stop-opacity="0.22"/>
    </linearGradient>
  </defs>
  <rect width="900" height="1200" rx="48" fill="url(#g)"/>
  <rect width="900" height="1200" rx="48" fill="url(#glow)"/>
  <rect width="900" height="1200" rx="48" fill="url(#sheen)"/>
  <circle cx="740" cy="220" r="210" fill="#ffffff" fill-opacity="0.06"/>
  <circle cx="140" cy="980" r="260" fill="#000000" fill-opacity="0.22"/>
  <path d="M80 320 C260 240, 420 400, 620 300 S860 220, 860 220" fill="none" stroke="${accent}" stroke-opacity="0.35" stroke-width="3"/>
  <path d="M80 380 C300 300, 480 460, 700 360" fill="none" stroke="#ffffff" stroke-opacity="0.12" stroke-width="2"/>
</svg>`
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}

/**
 * Central Engineering Highlights catalog (order, category, cover, skills).
 * Story copy lives in the profile's `stories.json`, keyed by story id; a
 * profile shows the stories it has copy for, in this order.
 */
export const STORY_CATALOG: readonly EngineeringStoryCatalogEntry[] = [
  {
    id: 'architecture-reusability',
    category: 'fe',
    cover: coverGradient({
      from: '#1A3A6B',
      via: '#243F78',
      to: '#3A2A6A',
      accent: '#7AD7FF',
    }),
    relatedSkillIds: [
      'javascript',
      'typescript',
      'system-design',
      'nx-monorepos',
    ],
  },
  {
    id: 'performance-engineering',
    category: 'fe',
    cover: coverGradient({
      from: '#0E3A42',
      via: '#155566',
      to: '#1A4A3A',
      accent: '#5EE7C8',
    }),
    relatedSkillIds: [
      'react',
      'typescript',
      'virtualization',
      'performance-optimization',
    ],
  },
  {
    id: 'configurable-systems',
    category: 'fe',
    cover: coverGradient({
      from: '#243056',
      via: '#334878',
      to: '#4A3060',
      accent: '#A8B8FF',
    }),
    relatedSkillIds: ['react', 'nextjs', 'typescript', 'system-design'],
  },
  {
    id: 'api-application-architecture',
    category: 'be',
    cover: coverGradient({
      from: '#10362E',
      via: '#1A4A42',
      to: '#22353A',
      accent: '#6FD6B5',
    }),
    relatedSkillIds: [
      'nestjs',
      'rest-apis',
      'validation',
      'backend-system-design',
    ],
  },
  {
    id: 'data-modeling-persistence',
    category: 'be',
    cover: coverGradient({
      from: '#14303A',
      via: '#1C4648',
      to: '#1E3A2E',
      accent: '#7FD0C4',
    }),
    relatedSkillIds: ['postgresql', 'sql', 'prisma'],
  },
  {
    id: 'reliable-ai-automation',
    category: 'ai',
    cover: coverGradient({
      from: '#2A1A58',
      via: '#3A2878',
      to: '#1A3858',
      accent: '#C9A0FF',
    }),
    relatedSkillIds: [
      'n8n',
      'workflow-automation',
      'llm-apis',
      'github-integration',
      'jira-integration',
    ],
  },
]

