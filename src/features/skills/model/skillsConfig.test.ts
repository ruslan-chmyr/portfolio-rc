import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { activeProfile } from '../../../content/profile/activeProfile'
import {
  DEFAULT_SKILL_BOARD_CATEGORY,
  SKILL_BOARD_CATEGORIES,
  SKILL_BOARD_CATEGORY_CONFIG,
  SKILLS,
  canSelectSkillBoardCategory,
  getBoardKeyLayout,
  getSkill,
  getSkillMapCoverage,
  getSkillsForBoard,
  skills,
} from './skillsConfig'
import {
  KEYBOARD_LAYOUT,
  MACROPAD_CELLS,
  countOccupiedCells,
  placeSkillsOnMacropad,
  resolveKeyboardLayout,
} from './keyboardLayout'
import { getSkillVisual } from './skillVisuals'
import {
  hasSkillDescription,
  resolveInspectedSkill,
  resolveSkillSelection,
} from '../lib/skillSelection'
import { SkillInspection } from '../components/SkillInspection'

describe('skillsConfig boards', () => {
  it('defaults to FE and exposes the profile boards in order (FE / AI, or FE / BE / AI)', () => {
    const expected = activeProfile.id === 'fullstack' ? ['fe', 'be', 'ai'] : ['fe', 'ai']
    expect(DEFAULT_SKILL_BOARD_CATEGORY).toBe('fe')
    expect(SKILL_BOARD_CATEGORIES).toEqual(expected)
    expect(Object.keys(SKILL_BOARD_CATEGORY_CONFIG)).toEqual(expected)
    expect(Object.keys(skills)).toEqual(expected)
    for (const board of expected) {
      expect(SKILL_BOARD_CATEGORY_CONFIG[board as 'fe']?.enabled).toBe(true)
      expect(canSelectSkillBoardCategory(board as 'fe')).toBe(true)
    }
    if (activeProfile.id === 'frontend') {
      // Backend board stays out of the Frontend profile entirely.
      expect(canSelectSkillBoardCategory('be')).toBe(false)
      expect(getSkillsForBoard('be')).toEqual([])
      expect(SKILLS.nestjs).toBeUndefined()
    }
  })

  it('includes exactly the approved FE skills', () => {
    const fe = getSkillsForBoard('fe').map((skill) => skill.name)
    expect(fe).toEqual([
      'TypeScript',
      'JavaScript',
      'React',
      'Next.js',
      'Redux Toolkit',
      'RTK Query',
      'REST APIs',
      'WebSockets',
      'System Design',
      'Micro Frontends',
      'Module Federation',
      'Nx / Monorepos',
      'Performance Optimization',
      'Virtualization',
      'Jest',
      'Vite',
      'CI/CD',
      'Material UI',
      'React Testing Library',
    ])
    expect(fe).toHaveLength(19)
  })

  it('includes exactly the approved AI skills', () => {
    const ai = getSkillsForBoard('ai').map((skill) => skill.name)
    expect(ai).toEqual([
      'n8n',
      'Workflow Automation',
      'Webhooks',
      'LLM APIs',
      'API Integrations',
      'Prompt Engineering',
      'AI Agents',
      'Data Extraction',
      'Data Enrichment',
      'Cursor',
      'Claude Code',
      'GitHub Copilot',
      'GitHub Integration',
      'Jira Integration',
      'MCP',
    ])
    expect(ai).toHaveLength(15)
  })

  it('keeps short keycap labels readable', () => {
    for (const skill of Object.values(SKILLS)) {
      expect(skill.shortLabel.length).toBeGreaterThan(0)
      expect(skill.shortLabel.length).toBeLessThanOrEqual(14)
    }
  })

  it('populates professional descriptions for all FE and AI skills', () => {
    const fe = getSkillsForBoard('fe')
    const ai = getSkillsForBoard('ai')
    expect(fe).toHaveLength(19)
    expect(ai).toHaveLength(15)
    for (const skill of [...fe, ...ai]) {
      expect(skill.description.trim().length).toBeGreaterThan(20)
      expect(skill.description).not.toMatch(/%|\byears?\b|\bproficien/i)
    }
    expect(SKILLS.typescript!.description).toContain('type-safe applications')
    expect(SKILLS.react!.description).toContain('Architecting complex React interfaces')
    expect(SKILLS['system-design']!.description).toContain('scalable frontend systems')
    expect(SKILLS.n8n!.description).toContain('multi-step AI automations')
    expect(SKILLS.mcp!.description).toContain('Model Context Protocol')
  })
})

describe('variable-width macropad placement', () => {
  it('fills exactly 20 cells for FE and AI with valid wide keys', () => {
    expect(getSkillMapCoverage('fe').complete).toBe(true)
    expect(getSkillMapCoverage('ai').complete).toBe(true)

    const fe = getBoardKeyLayout('fe')
    const ai = getBoardKeyLayout('ai')
    expect(countOccupiedCells(fe)).toBe(MACROPAD_CELLS)
    expect(countOccupiedCells(ai)).toBe(MACROPAD_CELLS)
    expect(fe).toHaveLength(19)
    expect(ai).toHaveLength(15)

    const virtualization = fe.find((key) => key.skillId === 'virtualization')
    expect(virtualization?.span).toBe(2)
    expect(virtualization?.row).toBe(2)
    expect(virtualization?.col).toBe(3)
    expect(SKILLS.virtualization!.shortLabel).toBe('Virtualization')

    const wideAi = ai.filter((key) => key.span === 2).map((key) => key.skillId)
    expect(wideAi).toEqual([
      'workflow-automation',
      'api-integrations',
      'prompt-engineering',
      'data-extraction',
      'data-enrichment',
    ])
  })

  it('never wraps a double-width key across rows or overlaps cells', () => {
    for (const board of ['fe', 'ai'] as const) {
      const placed = placeSkillsOnMacropad(getSkillsForBoard(board))
      const occupied = new Set<string>()
      for (const key of placed) {
        expect(key.col + key.span).toBeLessThanOrEqual(5)
        for (let c = key.col; c < key.col + key.span; c += 1) {
          const cell = `${key.row}:${c}`
          expect(occupied.has(cell)).toBe(false)
          occupied.add(cell)
        }
      }
      expect(occupied.size).toBe(MACROPAD_CELLS)
    }
  })
})

describe('keyboardLayout', () => {
  it('keeps a stable 5×4 chassis reference independent of skill spans', () => {
    const resolved = resolveKeyboardLayout()
    expect(KEYBOARD_LAYOUT).toHaveLength(20)
    expect(resolved).toHaveLength(20)
    expect(resolved.every((key) => Number.isFinite(key.worldX))).toBe(true)
    expect('skillId' in KEYBOARD_LAYOUT[0]).toBe(false)
  })
})

describe('skill visuals from config', () => {
  it('derives accent colors from the centralized skill definitions', () => {
    for (const skill of Object.values(SKILLS)) {
      const visual = getSkillVisual(skill.id)
      expect(visual.accent).toMatch(/^#[0-9A-Fa-f]{6}$/)
      expect(visual.legend).toMatch(/^#[0-9A-Fa-f]{6}$/)
    }
  })
})

describe('skill selection + inspection', () => {
  it('toggles selection off when the same skill is clicked again', () => {
    expect(resolveSkillSelection(null, 'react')).toBe('react')
    expect(resolveSkillSelection('react', 'react')).toBe('react')
    expect(resolveSkillSelection('react', 'vite')).toBe('vite')
  })

  it('treats empty descriptions as absent — no placeholder copy', () => {
    expect(hasSkillDescription('')).toBe(false)
    expect(hasSkillDescription('   ')).toBe(false)
    expect(hasSkillDescription('Typed APIs across the board.')).toBe(true)

    const authored = renderToStaticMarkup(
      createElement(SkillInspection, { skill: SKILLS.typescript }),
    )
    expect(authored).toContain('TypeScript')
    expect(authored).toContain('skills-inspection__description')
    expect(authored).toContain('type-safe applications')
    expect(authored).not.toContain('Coming soon')

    const emptyDescription = renderToStaticMarkup(
      createElement(SkillInspection, {
        skill: { ...SKILLS.typescript, description: '' },
      }),
    )
    expect(emptyDescription).toContain('TypeScript')
    expect(emptyDescription).not.toContain('skills-inspection__description')
    expect(emptyDescription).not.toContain('Coming soon')

    const idle = renderToStaticMarkup(createElement(SkillInspection, { skill: null }))
    expect(idle).toContain('data-mode="idle"')
    expect(idle).toContain('Beyond the stack.')
    expect(idle).toContain(
      'Tools, architecture, and the decisions behind what I build.',
    )
  })

  it('shows configured icons in inspection and leaves abstract skills text-only', () => {
    expect(SKILLS.typescript.icon).toBeTruthy()
    expect(SKILLS.react.icon).toBeTruthy()
    expect(SKILLS.nextjs.icon).toBeTruthy()
    expect(SKILLS['system-design'].icon).toBeUndefined()

    const withIcon = renderToStaticMarkup(
      createElement(SkillInspection, { skill: SKILLS.typescript }),
    )
    expect(withIcon).toContain('data-mode="skill"')
    expect(withIcon).toContain('skills-inspection__icon')
    expect(withIcon).toContain('data:image/svg+xml')

    const withoutIcon = renderToStaticMarkup(
      createElement(SkillInspection, { skill: SKILLS['system-design'] }),
    )
    expect(withoutIcon).toContain('System Design')
    expect(withoutIcon).not.toContain('skills-inspection__icon')
  })
})

describe('strict board-specific lookup', () => {
  it('restricts an explicit board lookup to that board', () => {
    expect(getSkill('react', 'fe')?.name).toBe('React')
    expect(getSkill('react', 'ai')).toBeUndefined()
    expect(getSkill('n8n', 'fe')).toBeUndefined()
    expect(getSkill('nestjs', 'fe')).toBeUndefined()
    // Without a board: the global lookup of the active boards.
    expect(getSkill('n8n')?.name).toBe('n8n')
  })

  it('returns nothing for an inactive board or a skill on no active board', () => {
    if (activeProfile.id === 'frontend') {
      expect(getSkill('typescript', 'be')).toBeUndefined()
      expect(getSkill('nestjs')).toBeUndefined()
      expect(getSkill('nestjs', 'be')).toBeUndefined()
    }
    expect(getSkill('typescript', 'fe')).toBe(SKILLS.typescript)
  })

  it('keeps the flat lookup in board then key order, without duplicates', () => {
    const expected = SKILL_BOARD_CATEGORIES.flatMap((board) => getSkillsForBoard(board).map((s) => s.id))
    expect(Object.keys(SKILLS)).toEqual([...new Set(expected)])
    expect(Object.keys(SKILLS).slice(0, 3)).toEqual(['typescript', 'javascript', 'react'])
  })

  it('derives visuals from the board definition', () => {
    expect(getSkillVisual('react', 'fe')).toEqual(getSkillVisual(getSkill('react', 'fe')!))
    expect(getSkillVisual('typescript', 'fe').iconUrl).toBeTruthy()
  })
})

describe('board-aware inspection', () => {
  it('resolves the selected skill on the active board and clears non-related keys', () => {
    expect(resolveInspectedSkill(null, 'fe', null)).toBeNull()
    expect(resolveInspectedSkill('react', 'fe', null)?.name).toBe('React')
    expect(resolveInspectedSkill('react', 'fe', new Set(['typescript']))).toBeNull()
    expect(resolveInspectedSkill('typescript', 'fe', null)).toBe(getSkill('typescript', 'fe'))
  })
})

describe.runIf(activeProfile.id === 'fullstack')('backend board (fullstack profile)', () => {
  it('fills the macropad with the draft backend skills, BE between FE and AI', () => {
    expect(SKILL_BOARD_CATEGORIES).toEqual(['fe', 'be', 'ai'])
    const be = getSkillsForBoard('be')
    expect(be.map((skill) => skill.name)).toEqual([
      'Node.js', 'NestJS', 'Express', 'TypeScript',
      'PostgreSQL', 'SQL', 'Prisma', 'Redis',
      'REST APIs', 'GraphQL', 'JWT', 'OAuth 2.0', 'Validation',
      'Docker', 'CI/CD', 'Backend Testing', 'Queues', 'Logging', 'Backend System Design',
    ])
    expect(getSkillMapCoverage('be').complete).toBe(true)
    expect(new Set(be.map((skill) => skill.group))).toEqual(
      new Set(['runtime', 'database', 'api-security', 'infrastructure']),
    )
  })

  it('reuses stable ids across boards with board-specific copy', () => {
    for (const id of ['typescript', 'rest-apis', 'cicd'] as const) {
      const fe = getSkill(id, 'fe')!
      const be = getSkill(id, 'be')!
      expect(be.name).toBe(fe.name)
      expect(be.description).not.toBe(fe.description)
      expect(be.group).not.toBe(fe.group)
      // The board-agnostic lookup keeps the first (Frontend) board's definition.
      expect(SKILLS[id]).toBe(fe)
    }
    expect(getSkill('nestjs', 'fe')).toBeUndefined()
    expect(getSkill('nestjs', 'ai')).toBeUndefined()
    expect(getSkill('nestjs', 'be')?.name).toBe('NestJS')
    // Keycaps keep the full name for inspection.
    expect(getSkill('postgresql', 'be')).toMatchObject({ name: 'PostgreSQL', shortLabel: 'PG' })
    expect(getSkill('backend-system-design', 'be')).toMatchObject({
      name: 'Backend System Design',
      shortLabel: 'BE System',
    })
    expect(resolveInspectedSkill('typescript', 'be', null)?.description).toBe(
      getSkill('typescript', 'be')!.description,
    )
  })

  it('selects backend skills only on the backend board', () => {
    expect(resolveInspectedSkill('nestjs', 'be', null)?.name).toBe('NestJS')
    expect(getBoardKeyLayout('be').map((key) => key.skillId)).toContain('postgresql')
    expect(getBoardKeyLayout('fe').map((key) => key.skillId)).not.toContain('postgresql')
  })
})
