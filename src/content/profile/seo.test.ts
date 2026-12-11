import { describe, expect, it } from 'vitest'
import { FIXTURE_ALT_MARKER, FIXTURE_ORIGIN, FIXTURE_SITE_ENV, fixtureContentTree, memorySource } from './__fixtures__/profileFixtures'
import { resolvePortfolioProfile, type ResolvedPortfolioProfile } from './profileConfig'
import {
  buildStructuredData,
  canonicalUrl,
  personId,
  renderHeadTags,
  renderRobotsTxt,
  renderSitemapXml,
  renderTitle,
} from './seo'

const tree = fixtureContentTree({ fullstackStatus: 'published' })
const resolve = (env: Record<string, string>, mode = 'production') =>
  resolvePortfolioProfile({ env: { ...FIXTURE_SITE_ENV, ...env }, mode, source: memorySource(tree) })
const input = (profile: ResolvedPortfolioProfile) => ({ profile, sameAs: ['https://github.com/fixture'] })

const frontend = resolve({ PORTFOLIO_DEPLOYMENT: 'production' })
const fullstack = resolve({ PORTFOLIO_DEPLOYMENT: 'production', VITE_PORTFOLIO_PROFILE: 'fullstack' })
const preview = resolve({ VERCEL_ENV: 'preview' })
const withoutDomain = (p: ResolvedPortfolioProfile): ResolvedPortfolioProfile => ({
  ...p,
  site: { ...p.site, siteUrl: null, portrait: null },
  indexable: false,
})

/** Parse the emitted JSON-LD back, as a validator would. */
const jsonLd = (head: string) =>
  JSON.parse(head.match(/<script type="application\/ld\+json">(.*?)<\/script>/)![1]!)

describe('profile-aware head metadata', () => {
  it('renders title, description, locale, Open Graph and Twitter from the profile', () => {
    const head = renderHeadTags(input(frontend))
    expect(renderTitle(input(frontend))).toBe('Fixture Person — Senior Frontend Engineer')
    expect(head).toContain('<meta name="description" content="Frontend fixture description." />')
    expect(head).toContain('<meta property="og:locale" content="en_US" />')
    expect(head).toContain('<meta property="og:title" content="Fixture Person — Senior Frontend Engineer" />')
    expect(head).toContain(`<meta property="og:image" content="${FIXTURE_ORIGIN}${frontend.ogImage!.publicPath}" />`)
    expect(head).toContain(`<meta name="twitter:image" content="${FIXTURE_ORIGIN}${frontend.ogImage!.publicPath}" />`)
    expect(head).toContain('<meta property="og:image:alt" content="Frontend fixture preview" />')
    expect(head).toContain('<meta name="twitter:card" content="summary_large_image" />')
    expect(head).not.toContain('noindex')
  })

  it('switches every profile-specific tag with the profile', () => {
    const head = renderHeadTags(input(fullstack))
    expect(head).toContain(`Senior ${FIXTURE_ALT_MARKER} Engineer`)
    expect(head).toContain(fullstack.ogImage!.publicPath)
    expect(head).not.toContain('Frontend fixture')
  })

  it('keeps canonical URL and entity ids identical across profiles', () => {
    for (const profile of [frontend, fullstack, preview]) {
      expect(renderHeadTags(input(profile))).toContain(`<link rel="canonical" href="${FIXTURE_ORIGIN}/" />`)
    }
    expect(canonicalUrl(fullstack.site)).toBe(canonicalUrl(frontend.site))
    expect(personId(frontend.site)).toBe(`${FIXTURE_ORIGIN}/#person`)
  })

  it('marks preview deployments noindex in the HTML', () => {
    expect(renderHeadTags(input(preview))).toContain('<meta name="robots" content="noindex, nofollow" />')
  })

  it('omits URL-dependent tags and stays noindex without a verified domain', () => {
    const head = renderHeadTags(input(withoutDomain(frontend)))
    expect(head).not.toMatch(/canonical|og:url|og:image"|twitter:image/)
    expect(head).toContain('<meta name="twitter:card" content="summary" />')
    expect(head).toContain('noindex')
  })

  it('escapes JSON-LD so content cannot close the script element', () => {
    const hostile = { ...frontend, manifest: { ...frontend.manifest, jobTitle: '</script><b>' } }
    expect(renderHeadTags(input(hostile))).not.toContain('</script><b>')
  })
})

describe('structured data', () => {
  it('links ProfilePage, WebSite and Person with stable ids', () => {
    const data = jsonLd(renderHeadTags(input(frontend)))
    const byType = Object.fromEntries(data['@graph'].map((n: { '@type': string }) => [n['@type'], n]))
    expect(data['@context']).toBe('https://schema.org')
    expect(byType.Person).toMatchObject({
      '@id': `${FIXTURE_ORIGIN}/#person`,
      url: `${FIXTURE_ORIGIN}/`,
      name: 'Fixture Person',
      jobTitle: 'Senior Frontend Engineer',
      knowsAbout: ['Frontend Fixtures'],
      image: `${FIXTURE_ORIGIN}/fixture-portrait.webp`,
      sameAs: ['https://github.com/fixture'],
    })
    expect(byType.WebSite).toMatchObject({
      '@id': `${FIXTURE_ORIGIN}/#website`,
      inLanguage: 'en-US',
      publisher: { '@id': `${FIXTURE_ORIGIN}/#person` },
    })
    expect(byType.ProfilePage).toMatchObject({
      '@id': `${FIXTURE_ORIGIN}/#profilepage`,
      mainEntity: { '@id': `${FIXTURE_ORIGIN}/#person` },
      isPartOf: { '@id': `${FIXTURE_ORIGIN}/#website` },
    })
  })

  it('changes only professional attributes between profiles', () => {
    const ids = (p: ResolvedPortfolioProfile) =>
      buildStructuredData(input(p))['@graph']!.map((n) => ('@id' in n ? n['@id'] : null))
    expect(ids(fullstack)).toEqual(ids(frontend))
    const person = buildStructuredData(input(fullstack))['@graph']![0]
    expect(person).toMatchObject({ jobTitle: `Senior ${FIXTURE_ALT_MARKER} Engineer` })
  })

  it('falls back to a single Person without a verified domain', () => {
    const data = buildStructuredData(input(withoutDomain(frontend)))
    expect(data).toMatchObject({ '@type': 'Person', name: 'Fixture Person' })
    expect(data).not.toHaveProperty('@id')
    expect(data).not.toHaveProperty('image')
  })
})

describe('robots.txt and sitemap.xml', () => {
  it('always allows crawling so noindex stays readable', () => {
    for (const profile of [frontend, preview, withoutDomain(frontend)]) {
      expect(renderRobotsTxt(profile)).toMatch(/^User-agent: \*\nAllow: \/\n/)
    }
  })

  it('publishes the sitemap only for indexable builds', () => {
    expect(renderSitemapXml(frontend)).toContain(`<loc>${FIXTURE_ORIGIN}/</loc>`)
    expect(renderRobotsTxt(frontend)).toContain(`Sitemap: ${FIXTURE_ORIGIN}/sitemap.xml`)
    expect(renderSitemapXml(preview)).toBeNull()
    expect(renderRobotsTxt(preview)).not.toContain('Sitemap')
  })

  it('is the same for every published profile', () => {
    expect(renderRobotsTxt(fullstack)).toBe(renderRobotsTxt(frontend))
    expect(renderSitemapXml(fullstack)).toBe(renderSitemapXml(frontend))
  })
})
