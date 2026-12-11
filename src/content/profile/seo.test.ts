import { describe, expect, it } from 'vitest'
import { fixtureContentTree, memorySource } from './__fixtures__/profileFixtures'
import { resolvePortfolioProfile, type ResolvedPortfolioProfile } from './profileConfig'
import {
  buildPersonJsonLd,
  canonicalUrl,
  personId,
  renderHeadTags,
  renderPrerender,
  renderRobotsTxt,
  renderSitemapXml,
  renderTitle,
} from './seo'

const tree = fixtureContentTree()
const resolve = (requested: string, mode: string) =>
  resolvePortfolioProfile({ requested, mode, source: memorySource(tree) })
const input = (profile: ResolvedPortfolioProfile) => ({
  profile,
  sameAs: ['https://github.com/fixture'],
  about: { lead: 'Lead <copy>.', detail: 'Detail copy.' },
})

const frontend = resolve('frontend', 'production')
const fullstack = resolve('fullstack', 'preview')

describe('profile-aware SEO', () => {
  it('renders title, description, Open Graph and Twitter from the profile', () => {
    const head = renderHeadTags(input(frontend))
    expect(renderTitle(input(frontend))).toBe('Fixture Person — Frontend Engineer')
    expect(head).toContain('<meta name="description" content="Frontend fixture description." />')
    expect(head).toContain('<meta property="og:title" content="Fixture Person — Frontend Engineer" />')
    expect(head).toContain('<meta property="og:image" content="https://fixture.example/og-image.png" />')
    expect(head).toContain('<meta property="og:image:alt" content="Frontend fixture preview" />')
    expect(head).toContain('<meta name="twitter:card" content="summary_large_image" />')
    expect(head).not.toContain('noindex')
  })

  it('keeps the canonical URL and Person identifier stable across profiles', () => {
    expect(canonicalUrl(frontend.site)).toBe('https://fixture.example/')
    expect(personId(frontend.site)).toBe('https://fixture.example/#person')
    expect(canonicalUrl(fullstack.site)).toBe(canonicalUrl(frontend.site))
    for (const profile of [frontend, fullstack]) {
      const head = renderHeadTags(input(profile))
      expect(head).toContain('<link rel="canonical" href="https://fixture.example/" />')
      expect(buildPersonJsonLd(input(profile))).toMatchObject({
        '@id': 'https://fixture.example/#person',
        url: 'https://fixture.example/',
        name: 'Fixture Person',
      })
    }
  })

  it('switches JSON-LD professional attributes with the profile', () => {
    expect(buildPersonJsonLd(input(frontend))).toMatchObject({
      jobTitle: 'Frontend Engineer',
      description: 'Frontend fixture description.',
      knowsAbout: ['Frontend Fixtures'],
      sameAs: ['https://github.com/fixture'],
    })
    expect(buildPersonJsonLd(input(fullstack)).jobTitle).toBe(fullstack.manifest.jobTitle)
  })

  it('marks non-production and draft builds noindex in the HTML itself', () => {
    expect(renderHeadTags(input(fullstack))).toContain('<meta name="robots" content="noindex, nofollow" />')
    expect(renderHeadTags(input(resolve('frontend', 'preview')))).toContain('noindex')
  })

  it('omits URL-dependent tags until a verified domain exists', () => {
    const noDomain = { ...frontend, site: { ...frontend.site, siteUrl: null } }
    const head = renderHeadTags(input(noDomain))
    expect(head).not.toMatch(/canonical|og:url|og:image"|twitter:image/)
    expect(head).toContain('<meta name="twitter:card" content="summary" />')
    expect(buildPersonJsonLd(input(noDomain))).not.toHaveProperty('@id')
    expect(renderSitemapXml(noDomain.site)).toBeNull()
    expect(renderRobotsTxt(noDomain.site)).toBe('User-agent: *\nAllow: /\n')
  })

  it('generates robots.txt and sitemap.xml independently of the profile', () => {
    expect(renderRobotsTxt(frontend.site)).toBe(renderRobotsTxt(fullstack.site))
    expect(renderRobotsTxt(frontend.site)).toContain('Sitemap: https://fixture.example/sitemap.xml')
    expect(renderSitemapXml(frontend.site)).toContain('<loc>https://fixture.example/</loc>')
  })

  it('prerenders escaped semantic content with the resume link', () => {
    const html = renderPrerender(input(frontend))
    expect(html).toContain('<h1>Fixture Person — Frontend Engineer</h1>')
    expect(html).toContain('<p>Lead &lt;copy&gt;.</p>')
    expect(html).toContain('<a href="/resume.pdf">')
  })

  it('escapes JSON-LD so content cannot close the script element', () => {
    const hostile = { ...frontend, manifest: { ...frontend.manifest, jobTitle: '</script><b>' } }
    expect(renderHeadTags(input(hostile))).not.toContain('</script><b>')
  })
})
