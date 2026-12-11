import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createFileContentSource, readFallbackContent } from '../../../config/portfolioProfilePlugin'
import { EXPERIENCE_CV_PDF_URL } from '../../features/experience/model/experienceConfig'
import { PROJECT_BOOK_ORDER } from '../../features/projects/model/projectBookData'
import { SKILLS } from '../../features/skills/model/skillsConfig'
import { engineeringStories } from '../../features/skills/model/storiesConfig'
import {
  aboutContent,
  experienceContent,
  projectCaseStudies,
  projectsContent,
  siteContent,
  skillsContent,
  storiesContent,
} from '../index'
import { activeProfile } from './activeProfile'
import { heroTitle } from './composeContent'
import { resolvePortfolioProfile, toRuntimeProfile } from './profileConfig'
import { renderHeadTags, renderTitle } from './seo'
import { renderSemanticFallback } from './semanticFallback'

/**
 * Checks the real content of whichever profile this run was built with.
 * Deliberately independent of configuration (resume URL, OG image, domain):
 * adding real production assets must not break these tests.
 */
const source = createFileContentSource('src/content')
const resolved = resolvePortfolioProfile({ env: process.env, mode: 'test', source })

describe('active profile (real content)', () => {
  it('is the profile the app was built with', () => {
    expect(activeProfile).toEqual(toRuntimeProfile(resolved))
    expect(EXPERIENCE_CV_PDF_URL).toBe(activeProfile.resumeUrl)
  })

  it('keeps visible titles and SEO metadata consistent', () => {
    const { jobTitle, seo } = resolved.manifest
    expect(heroTitle(aboutContent.heroWords)).toBe(jobTitle)
    // "Name — Role", where the role is the job title or its tail
    // (e.g. "Full Stack Engineer" for "Senior Full Stack Engineer").
    const prefix = `${siteContent.name} — `
    expect(seo.title.startsWith(prefix)).toBe(true)
    expect(jobTitle.endsWith(seo.title.slice(prefix.length))).toBe(true)
    expect(seo.openGraph.title).toBe(seo.title)
    expect(renderTitle({ profile: resolved })).toContain(seo.title.slice(prefix.length))
    expect(renderHeadTags({ profile: resolved, sameAs: [] })).toContain(`"jobTitle":"${jobTitle}"`)
  })

  it('renders a fallback with the same content as the app', () => {
    const html = renderSemanticFallback(readFallbackContent(resolved, source))
    const text = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    expect(html).toContain(text(aboutContent.intro.lead))
    for (const entry of experienceContent.entries) expect(html).toContain(text(entry.summary))
    for (const id of PROJECT_BOOK_ORDER) expect(html).toContain(`<h3>${text(projectCaseStudies[id]!.title)}</h3>`)
    for (const story of Object.values(storiesContent.items)) expect(html).toContain(text(story!.title))
    expect(html.includes('>Resume<')).toBe(activeProfile.resumeUrl !== '')
  })

  it('keeps the book cover profile-neutral (no title or year range)', () => {
    expect(JSON.stringify(projectsContent.book)).not.toMatch(/frontend|full ?stack|20\d\d/i)
  })

  it('covers every skill and story the keyboard and carousel define in code', () => {
    expect(Object.keys(skillsContent.items).sort()).toEqual(Object.keys(SKILLS).sort())
    expect(Object.keys(storiesContent.items).sort()).toEqual(engineeringStories.map((s) => s.id).sort())
    for (const story of engineeringStories) {
      for (const skillId of story.relatedSkillIds) expect(skillsContent.items).toHaveProperty(skillId)
    }
  })
})

describe('draft isolation', () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name)
      return statSync(path).isDirectory() ? files(path) : [path]
    })

  it('keeps the draft fullstack profile out of production builds', () => {
    expect(() =>
      resolvePortfolioProfile({
        env: { VITE_PORTFOLIO_PROFILE: 'fullstack', PORTFOLIO_DEPLOYMENT: 'production' },
        mode: 'production',
        source,
      }),
    ).toThrow(/draft/)
  })

  it('loads profile content only through the @profile alias in src/content/index.ts', () => {
    const offenders = files('src')
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$|__fixtures__/.test(f))
      .filter((f) => relative('src', f) !== join('content', 'index.ts'))
      .filter((f) => /from ['"](@profile\/|[./]*content\/profiles\/|\.\/profiles\/)/.test(readFileSync(f, 'utf8')))
    expect(offenders).toEqual([])
  })

  it('never ships profile assets through public/', () => {
    expect(files('public').filter((f) => /\.pdf$|og-image|\/og\//i.test(f))).toEqual([])
  })
})
