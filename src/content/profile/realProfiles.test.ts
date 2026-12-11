import { describe, expect, it } from 'vitest'
import { createFileContentSource, readFallbackContent } from '../../../config/portfolioProfilePlugin'
import { MACROPAD_CELLS, countOccupiedCells, placeSkillsOnMacropad } from '../../features/skills/model/keyboardLayout'
import {
  KNOWN_SKILL_BOARD_CATEGORIES,
  SKILL_CATALOG,
  type SkillBoardCategory,
} from '../../features/skills/model/skillCatalog'
import { STORY_CATALOG } from '../../features/skills/model/storyCatalog'
import type { SkillsContent, StoriesContent } from '../types'
import { PORTFOLIO_PROFILE_IDS, resolvePortfolioProfile, type PortfolioProfileId } from './profileConfig'
import { renderHeadTags, renderTitle } from './seo'
import { renderSemanticFallback } from './semanticFallback'

/**
 * The real content of every profile, checked in one run against the code-level
 * keyboard and story catalogs (which import no content), whatever profile the
 * run itself was built with.
 */
const source = createFileContentSource('src/content')
const read = <T,>(id: PortfolioProfileId, file: string) => source.readJson(`profiles/${id}/${file}`) as T
const resolve = (env: Record<string, string>, mode = 'development') =>
  resolvePortfolioProfile({ env, mode, source })

const EXPECTED_BOARDS: Record<PortfolioProfileId, SkillBoardCategory[]> = {
  frontend: ['fe', 'ai'],
  fullstack: ['fe', 'be', 'ai'],
}
const FRONTEND_STORIES = [
  'architecture-reusability',
  'performance-engineering',
  'configurable-systems',
  'reliable-ai-automation',
]
const BACKEND_STORIES = ['api-application-architecture', 'data-modeling-persistence']
// Backend draft topics (existing copy may mention "backend services" factually).
const BACKEND_TERMS = /node\.?js|nestjs|postgres|prisma|redis|graphql|docker|backend (development|system|testing)/i

describe.each(PORTFOLIO_PROFILE_IDS)('%s profile content', (id) => {
  const skills = read<SkillsContent>(id, 'skills.json')
  const stories = read<StoriesContent>(id, 'stories.json')
  const boards = Object.keys(skills.categories.boards) as SkillBoardCategory[]
  const boardIds = (board: SkillBoardCategory) => SKILL_CATALOG[board].map((s) => s.id as string)

  it('declares its own keyboard boards, in canonical order', () => {
    expect(boards).toEqual(EXPECTED_BOARDS[id])
    expect(KNOWN_SKILL_BOARD_CATEGORIES.filter((b) => boards.includes(b))).toEqual(boards)
  })

  it('has copy for exactly the skills on its boards, and labels for their groups', () => {
    const onBoards = new Set(boards.flatMap(boardIds))
    expect(new Set(Object.keys(skills.items))).toEqual(onBoards)
    for (const board of boards) {
      for (const entry of SKILL_CATALOG[board]) {
        const copy = skills.items[entry.id]!
        expect(copy.name.trim()).not.toBe('')
        expect(copy.shortLabel.length).toBeLessThanOrEqual(14)
        expect(copy.description.trim().length).toBeGreaterThan(20)
        expect(skills.groups[entry.group], `${board}/${entry.group}`).toBeTruthy()
      }
      // Each board fills the 5 × 4 macropad exactly.
      const placed = placeSkillsOnMacropad(
        SKILL_CATALOG[board].map((e) => ({ ...e, shortLabel: skills.items[e.id]!.shortLabel })),
      )
      expect(placed).toHaveLength(SKILL_CATALOG[board].length)
      expect(countOccupiedCells(placed)).toBe(MACROPAD_CELLS)
    }
    // Board-specific copy only targets a board that shows the skill.
    for (const [skillId, copy] of Object.entries(skills.items)) {
      for (const board of Object.keys(copy!.boards ?? {}) as SkillBoardCategory[]) {
        expect(boards).toContain(board)
        expect(boardIds(board)).toContain(skillId)
      }
    }
  })

  it('shows stories whose keys exist on the board they flip to', () => {
    const storyIds = Object.keys(stories.items)
    const catalogIds = STORY_CATALOG.map((s) => s.id as string)
    for (const storyId of storyIds) expect(catalogIds).toContain(storyId)
    for (const story of STORY_CATALOG.filter((s) => storyIds.includes(s.id))) {
      expect(boards).toContain(story.category)
      expect(stories.categoryLabels[story.category]).toBeTruthy()
      for (const skillId of story.relatedSkillIds) expect(boardIds(story.category)).toContain(skillId)
    }
  })

  it('resolves for development and preview builds, noindex', () => {
    const env = { VITE_PORTFOLIO_PROFILE: id }
    for (const profile of [resolve(env), resolve(env, 'preview'), resolve({ ...env, VERCEL_ENV: 'preview' }, 'production')]) {
      expect(profile.id).toBe(id)
      expect(profile.indexable).toBe(false)
      expect(renderHeadTags({ profile, sameAs: [] })).toContain('noindex')
    }
  })
})

describe('frontend profile (backward compatibility)', () => {
  const skills = read<SkillsContent>('frontend', 'skills.json')
  const stories = read<StoriesContent>('frontend', 'stories.json')

  it('keeps only the FE / AI boards and its four stories', () => {
    expect(Object.keys(skills.categories.boards)).toEqual(['fe', 'ai'])
    expect(Object.keys(stories.items)).toEqual(FRONTEND_STORIES)
    expect(stories.categoryLabels).toEqual({ fe: 'Frontend', ai: 'AI' })
  })

  it('carries no backend draft content', () => {
    for (const file of ['about.json', 'intro.json', 'skills.json', 'stories.json', 'profile.json']) {
      expect(JSON.stringify(read('frontend', file)), file).not.toMatch(BACKEND_TERMS)
    }
  })

  it('stays the published Senior Frontend Engineer profile', () => {
    const profile = resolve({ PORTFOLIO_DEPLOYMENT: 'production' }, 'production')
    expect(profile.id).toBe('frontend')
    expect(profile.manifest.status).toBe('published')
    expect(renderTitle({ profile })).toContain('Senior Frontend Engineer')
  })
})

describe('fullstack draft profile', () => {
  const env = { VITE_PORTFOLIO_PROFILE: 'fullstack' }
  const profile = resolve(env)
  const frontend = resolve({})
  const stories = read<StoriesContent>('fullstack', 'stories.json')
  const frontendStories = read<StoriesContent>('frontend', 'stories.json')

  it('is a complete draft that is rejected for production and local production builds', () => {
    expect(profile.manifest.status).toBe('draft')
    expect(() => resolve({ ...env, PORTFOLIO_DEPLOYMENT: 'production' }, 'production')).toThrow(/draft/)
    expect(() => resolve({ ...env, VERCEL_ENV: 'production' }, 'production')).toThrow(/draft/)
    expect(() => resolve(env, 'production')).toThrow(/draft/)
  })

  it('uses one level-neutral title everywhere: hero, jobTitle, HTML and OG titles, JSON-LD', () => {
    const title = 'Full Stack Engineer'
    const about = read<{ heroLines: Record<string, string> }>('fullstack', 'about.json')
    expect(Object.values(about.heroLines)).toEqual(['Full', 'Stack', 'Engineer'])
    expect(profile.manifest.jobTitle).toBe(title)
    expect(profile.manifest.seo.title).toBe(`Ruslan Chmyr — ${title}`)
    expect(profile.manifest.seo.openGraph.title).toBe(`Ruslan Chmyr — ${title}`)
    const head = renderHeadTags({ profile, sameAs: [] })
    expect(renderTitle({ profile })).toContain(`Ruslan Chmyr — ${title}`)
    expect(head).toContain(`"jobTitle":"${title}"`)
    expect(head).toContain('noindex')
    // No seniority level in the Full Stack positioning.
    for (const file of ['profile.json', 'about.json', 'intro.json']) {
      expect(JSON.stringify(read('fullstack', file)), file).not.toMatch(/\b(senior|middle|junior)\b/i)
    }
    // Years refer to frontend experience only.
    expect(JSON.stringify(read('fullstack', 'about.json'))).toContain('7+ years of commercial frontend experience')
  })

  it('shares the canonical identity and uses its own resume variable', () => {
    expect(profile.site).toEqual(frontend.site)
    expect(profile.resumeUrl).toBe('')
    expect(resolve({ ...env, VITE_FULLSTACK_RESUME_URL: 'https://example.com/fs' }).resumeUrl).toBe(
      'https://example.com/fs',
    )
    // The frontend variable never leaks into the fullstack build.
    expect(resolve({ ...env, VITE_FRONTEND_RESUME_URL: 'https://example.com/fe' }).resumeUrl).toBe('')
  })

  it('renders its own semantic fallback, skills grouped by its boards with board-specific copy', () => {
    const html = renderSemanticFallback(readFallbackContent(profile, source))
    expect(html).toContain('<h1>Ruslan Chmyr — Full Stack Engineer</h1>')
    expect(html).toContain('API &amp; Application Architecture')
    expect(html).toContain('Data Modeling &amp; Persistence')
    const boardHeadings = [...html.matchAll(/<h3>(Frontend Engineering|Backend Engineering|AI &amp; Automation)<\/h3>/g)]
    expect(boardHeadings.map((m) => m[1])).toEqual(['Frontend Engineering', 'Backend Engineering', 'AI &amp; Automation'])
    const skills = read<SkillsContent>('fullstack', 'skills.json')
    const typescript = skills.items.typescript!
    const backend = html.slice(html.indexOf('<h3>Backend Engineering</h3>'), html.indexOf('<h3>AI &amp; Automation</h3>'))
    expect(backend).toContain(typescript.boards!.be!.description!)
    expect(backend).toContain('<dt>PostgreSQL</dt>')
    expect(html.slice(0, html.indexOf('<h3>Backend Engineering</h3>'))).toContain(typescript.description)
    // Historical titles stay ("Senior Frontend Engineer" is a real role); the positioning changes.
    const frontendLead = read<{ intro: { lead: string } }>('frontend', 'about.json').intro.lead
    expect(html).not.toContain(frontendLead.slice(0, 40))
  })

  it('keeps the Frontend fallback free of backend draft content', () => {
    const html = renderSemanticFallback(readFallbackContent(frontend, source))
    expect(html).toContain('<h1>Ruslan Chmyr — Senior Frontend Engineer</h1>')
    expect([...html.matchAll(/<h3>(Frontend Engineering|Backend Engineering|AI &amp; Automation)<\/h3>/g)].map((m) => m[1])).toEqual([
      'Frontend Engineering',
      'AI &amp; Automation',
    ])
    expect(html).not.toContain('Backend Engineering')
    expect(html).not.toContain('API &amp; Application Architecture')
    expect(html).not.toContain(read<SkillsContent>('fullstack', 'skills.json').items.typescript!.boards!.be!.description!)
    expect(html).not.toMatch(BACKEND_TERMS)
  })

  it('keeps the four commercial stories verbatim and adds the two backend drafts before AI', () => {
    const ids = Object.keys(stories.items)
    expect(STORY_CATALOG.map((s) => s.id).filter((s) => ids.includes(s))).toEqual([
      ...FRONTEND_STORIES.slice(0, 3),
      ...BACKEND_STORIES,
      FRONTEND_STORIES[3],
    ])
    for (const storyId of FRONTEND_STORIES) {
      expect(stories.items[storyId as 'architecture-reusability']).toEqual(
        frontendStories.items[storyId as 'architecture-reusability'],
      )
    }
    for (const storyId of BACKEND_STORIES) {
      const story = STORY_CATALOG.find((s) => s.id === storyId)!
      expect(story.category).toBe('be')
      expect(stories.items[story.id]!.outcome).toMatch(/^Draft learning scenario/)
    }
  })

  it('keeps experience and project facts: no invented backend work', () => {
    const experience = read<{ entries: Record<string, { summary: string; tags: string[] }> }>(
      'fullstack',
      'experience.json',
    )
    const projects = read<{ order: string[]; studies: Record<string, { role: string; contributions: string[] }> }>(
      'fullstack',
      'projects.json',
    )
    const frontendProjects = read<typeof projects>('frontend', 'projects.json')
    expect(JSON.stringify(experience)).not.toMatch(BACKEND_TERMS)
    expect(JSON.stringify(projects)).not.toMatch(BACKEND_TERMS)
    expect(projects.order).toEqual(frontendProjects.order)
    for (const projectId of projects.order) {
      expect(projects.studies[projectId]!.role).toBe(frontendProjects.studies[projectId]!.role)
      expect(projects.studies[projectId]!.contributions).toEqual(
        frontendProjects.studies[projectId]!.contributions,
      )
    }
  })
})
