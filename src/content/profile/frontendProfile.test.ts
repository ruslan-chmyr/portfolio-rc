import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'
import { describe, expect, it } from 'vitest'
import { createFileContentSource } from '../../../config/portfolioProfilePlugin'
import { EXPERIENCE_CV_PDF_URL } from '../../features/experience/model/experienceConfig'
import { PROJECT_BOOK_ORDER } from '../../features/projects/model/projectBookData'
import { aboutContent, contactContent, projectsContent, siteContent } from '../index'
import { activeProfile } from './activeProfile'
import { resolvePortfolioProfile, toRuntimeProfile } from './profileConfig'
import { buildPersonJsonLd, renderHeadTags, renderPrerender, renderTitle } from './seo'

const source = createFileContentSource('src/content')
const production = resolvePortfolioProfile({ requested: undefined, mode: 'production', source })
const seoInput = {
  profile: production,
  sameAs: Object.values(contactContent.socials).map((s) => s.href),
  about: aboutContent.intro,
}

describe('published frontend profile (real content)', () => {
  it('is the default, published and buildable for production', () => {
    expect(production.id).toBe('frontend')
    expect(production.manifest.status).toBe('published')
    expect(production.indexable).toBe(true)
  })

  it('is the profile the app and tests were built with', () => {
    expect(activeProfile).toEqual(
      toRuntimeProfile(resolvePortfolioProfile({ requested: process.env.VITE_PORTFOLIO_PROFILE, mode: 'test', source })),
    )
  })

  it('keeps visible content and SEO metadata consistent', () => {
    const { senior, frontend, engineer } = aboutContent.heroWords
    const { jobTitle, seo } = production.manifest
    expect(`${senior} ${frontend} ${engineer}`).toBe(jobTitle)
    expect(seo.title).toBe(`${siteContent.name} — ${jobTitle}`)
    expect(seo.openGraph.title).toBe(seo.title)
    expect(renderTitle(seoInput)).toContain(jobTitle)
    expect(renderPrerender(seoInput)).toContain(`<h1>${siteContent.name} — ${jobTitle}</h1>`)
    expect(renderPrerender(seoInput)).toContain(aboutContent.intro.lead)
    expect(buildPersonJsonLd(seoInput)).toMatchObject({ name: siteContent.name, jobTitle })
  })

  it('wires the resume link and Open Graph image from the profile', () => {
    expect(EXPERIENCE_CV_PDF_URL).toBe(production.resumeUrl)
    // No resume or social image is published yet; both stay off until added.
    expect(production.resumeUrl).toBe('')
    expect(production.ogImagePath).toBeNull()
    expect(renderHeadTags(seoInput)).not.toContain('og:image')
  })

  it('takes the book selection and cover period from the profile', () => {
    expect(PROJECT_BOOK_ORDER).toEqual(['angelbe', 'revealio', 'alty', 'gamification-widgets', 'igaming-backoffice'])
    expect(projectsContent.book.years).toBe('2022 — 2026')
  })
})

describe('draft isolation', () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name)
      return statSync(path).isDirectory() ? files(path) : [path]
    })

  it('keeps the unpublished fullstack profile out of production builds', () => {
    expect(() => resolvePortfolioProfile({ requested: 'fullstack', mode: 'production', source })).toThrow(/draft/)
  })

  it('loads profile content only through the @profile alias in src/content/index.ts', () => {
    const offenders = files('src')
      .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$|__fixtures__/.test(f))
      .filter((f) => relative('src', f) !== join('content', 'index.ts'))
      .filter((f) => /from ['"](@profile\/|[./]*content\/profiles\/|\.\/profiles\/)/.test(readFileSync(f, 'utf8')))
    expect(offenders).toEqual([])
  })

  it('never ships profile assets through public/', () => {
    expect(files('public').filter((f) => /\.pdf$|og-image/i.test(f))).toEqual([])
  })
})
