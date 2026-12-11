import { describe, expect, it } from 'vitest'
import { FIXTURE_ALT_MARKER, FIXTURE_ORIGIN, FIXTURE_SITE_ENV, fixtureContentTree, memorySource } from './__fixtures__/profileFixtures'
import {
  DEFAULT_PORTFOLIO_PROFILE,
  parseProfileId,
  parseSiteOrigin,
  ProfileConfigError,
  resolveDeployment,
  resolveResumeUrl,
  resolveSiteUrl,
  resolvePortfolioProfile,
  toRuntimeProfile,
} from './profileConfig'

type Env = Record<string, string | undefined>
const PRODUCTION: Env = { PORTFOLIO_DEPLOYMENT: 'production', ...FIXTURE_SITE_ENV }

const resolveWith = (
  env: Env = PRODUCTION,
  mode = 'production',
  tree: Record<string, unknown> = fixtureContentTree(),
) => resolvePortfolioProfile({ env, mode, source: memorySource(tree) })

describe('parseProfileId', () => {
  it('defaults to frontend when unset or blank', () => {
    expect(DEFAULT_PORTFOLIO_PROFILE).toBe('frontend')
    expect(parseProfileId(undefined)).toBe('frontend')
    expect(parseProfileId('  ')).toBe('frontend')
  })

  it('accepts an explicit known profile', () => {
    expect(parseProfileId('frontend')).toBe('frontend')
    expect(parseProfileId(' fullstack ')).toBe('fullstack')
  })

  it.each(['Frontend', 'backend', 'full-stack'])('rejects "%s" with the valid options', (value) => {
    expect(() => parseProfileId(value)).toThrow(ProfileConfigError)
    expect(() => parseProfileId(value)).toThrow(/frontend, fullstack/)
  })
})

describe('deployment-aware indexing', () => {
  it('reads PORTFOLIO_DEPLOYMENT first, then VERCEL_ENV, else unknown', () => {
    expect(resolveDeployment({ PORTFOLIO_DEPLOYMENT: 'preview', VERCEL_ENV: 'production' })).toBe('preview')
    expect(resolveDeployment({ VERCEL_ENV: 'production' })).toBe('production')
    expect(resolveDeployment({ VERCEL_ENV: 'preview' })).toBe('preview')
    expect(resolveDeployment({})).toBe('unknown')
    expect(() => resolveDeployment({ PORTFOLIO_DEPLOYMENT: 'prod' })).toThrow(/production, preview, development/)
  })

  it('indexes a published profile in a production deployment with a verified domain', () => {
    expect(resolveWith(PRODUCTION).indexable).toBe(true)
    expect(resolveWith({ VERCEL_ENV: 'production', ...FIXTURE_SITE_ENV }).indexable).toBe(true)
  })

  it.each([
    ['Vercel preview deployment', { VERCEL_ENV: 'preview' }, 'production', /deployment is "preview"/],
    ['development deployment', { VERCEL_ENV: 'development' }, 'production', /deployment is "development"/],
    ['unknown deployment (local build)', {}, 'production', /deployment is "unknown"/],
    ['non-production Vite mode', PRODUCTION, 'preview', /Vite mode is "preview"/],
  ])('keeps a %s noindex', (_label, env, mode, reason) => {
    const profile = resolveWith(env as Env, mode)
    expect(profile.indexable).toBe(false)
    expect(profile.noindexReasons.join('; ')).toMatch(reason)
  })

  it('never indexes without a verified production domain', () => {
    for (const value of [undefined, '', '   ']) {
      const profile = resolveWith({ PORTFOLIO_DEPLOYMENT: 'production', PORTFOLIO_SITE_URL: value })
      expect(profile.indexable).toBe(false)
      expect(profile.site.siteUrl).toBeNull()
      expect(profile.noindexReasons).toContain('PORTFOLIO_SITE_URL is not set')
    }
  })


  it('refuses a draft profile for production and unknown deployments', () => {
    const fullstack = { VITE_PORTFOLIO_PROFILE: 'fullstack' }
    expect(() => resolveWith({ ...fullstack, ...PRODUCTION })).toThrow(/draft and cannot be built for production/)
    expect(() => resolveWith(fullstack)).toThrow(/draft/)
  })

  it('previews a draft profile in preview deployments and preview mode, always noindex', () => {
    const fullstack = { VITE_PORTFOLIO_PROFILE: 'fullstack' }
    expect(resolveWith({ ...fullstack, VERCEL_ENV: 'preview' }).indexable).toBe(false)
    expect(resolveWith(fullstack, 'preview').indexable).toBe(false)
  })
})

describe('origin and resume URLs (URL API)', () => {
  it('normalizes a bare https origin', () => {
    expect(parseSiteOrigin('https://Example.com/')).toBe('https://example.com')
  })

  it.each([
    'http://example.com',
    'https://example.com/path',
    'https://example.com/?q=1',
    'https://example.com/?',
    'https://example.com/#top',
    'https://example.com#',
    'https://user:pass@example.com',
    'example.com',
  ])('rejects site origin %s', (value) => {
    expect(() => parseSiteOrigin(value)).toThrow(ProfileConfigError)
  })

  it('resolves the active profile resume URL from its own variable only', () => {
    const env = {
      ...PRODUCTION,
      VITE_FRONTEND_RESUME_URL: 'https://drive.google.com/file/d/frontend/view',
      VITE_FULLSTACK_RESUME_URL: 'https://drive.google.com/file/d/fullstack/view',
    }
    expect(resolveWith(env).resumeUrl).toBe('https://drive.google.com/file/d/frontend/view')
    expect(
      resolveWith({ ...env, VITE_PORTFOLIO_PROFILE: 'fullstack', PORTFOLIO_DEPLOYMENT: 'preview' }).resumeUrl,
    ).toBe('https://drive.google.com/file/d/fullstack/view')
  })

  it('leaves the resume empty when unset and rejects non-https URLs', () => {
    expect(resolveWith(PRODUCTION).resumeUrl).toBe('')
    expect(() => resolveWith({ ...PRODUCTION, VITE_FRONTEND_RESUME_URL: 'http://example.com/cv' })).toThrow(/https/)
    expect(() => resolveWith({ ...PRODUCTION, VITE_FRONTEND_RESUME_URL: 'not a url' })).toThrow(/valid absolute URL/)
  })

  it('exposes only id, indexability and resume URL to the browser', () => {
    const env = { ...PRODUCTION, VITE_FRONTEND_RESUME_URL: 'https://example.com/cv' }
    expect(toRuntimeProfile(resolveWith(env))).toEqual({
      id: 'frontend',
      indexable: true,
      resumeUrl: 'https://example.com/cv',
    })
  })
})

describe('Open Graph image path', () => {
  it('is profile-specific and content-hashed', () => {
    const published = fixtureContentTree({ fullstackStatus: 'published' })
    const frontend = resolveWith(PRODUCTION, 'production', published)
    const fullstack = resolveWith({ ...PRODUCTION, VITE_PORTFOLIO_PROFILE: 'fullstack' }, 'production', published)
    expect(frontend.ogImage?.publicPath).toMatch(/^\/og\/frontend-\w+\.png$/)
    expect(fullstack.ogImage?.publicPath).toMatch(/^\/og\/fullstack-\w+\.png$/)

    const changed = fixtureContentTree()
    changed['profiles/frontend/assets/og-image.png'] = 'new-image-bytes-of-another-length'
    expect(resolveWith(PRODUCTION, 'production', changed).ogImage?.publicPath).not.toBe(frontend.ogImage?.publicPath)
  })

  it('is absent when the profile declares no image', () => {
    const tree = fixtureContentTree()
    ;(tree['profiles/frontend/profile.json'] as { seo: { openGraph: { image: unknown } } }).seo.openGraph.image = null
    expect(resolveWith(PRODUCTION, 'production', tree).ogImage).toBeNull()
  })

  it('rejects a declared image that does not exist', () => {
    const tree = fixtureContentTree()
    delete tree['profiles/frontend/assets/og-image.png']
    expect(() => resolveWith(PRODUCTION, 'production', tree)).toThrow(/og-image\.png does not exist/)
  })
})

describe('profile completeness and cross-references', () => {
  it('resolves a complete alternate profile with its own content', () => {
    const profile = resolveWith(
      { ...PRODUCTION, VITE_PORTFOLIO_PROFILE: 'fullstack' },
      'production',
      fixtureContentTree({ fullstackStatus: 'published' }),
    )
    expect(profile.id).toBe('fullstack')
    expect(profile.indexable).toBe(true)
    expect(profile.manifest.jobTitle).toBe(`Senior ${FIXTURE_ALT_MARKER} Engineer`)
  })

  it('names missing files', () => {
    const tree = fixtureContentTree()
    delete tree['profiles/frontend/skills.json']
    expect(() => resolveWith(PRODUCTION, 'production', tree)).toThrow(/missing files: skills\.json/)
  })

  it('names missing nested fields across profile files', () => {
    const tree = fixtureContentTree()
    const about = tree['profiles/frontend/about.json'] as { intro: { lead: string }; heroLines: { lineThree?: string } }
    about.intro.lead = ' '
    delete about.heroLines.lineThree
    ;(tree['profiles/frontend/stories.json'] as { panel: object }).panel = {}
    expect(() => resolveWith(PRODUCTION, 'production', tree)).toThrow(
      /about\.json heroLines\.lineThree.*about\.json intro\.lead.*stories\.json panel\.ariaLabel/,
    )
  })

  it('rejects overrides that do not match shared facts', () => {
    const tree = fixtureContentTree()
    tree['profiles/frontend/experience.json'] = { entries: { unknown: { summary: 'x', tags: [] } } }
    ;(tree['profiles/frontend/projects.json'] as { order: string[] }).order = ['missing-project']
    expect(() => resolveWith(PRODUCTION, 'production', tree)).toThrow(
      /no summary\/tags for entry "fixture-co".*unknown entry "unknown".*"missing-project", which has no shared facts/,
    )
  })

  it('rejects incomplete stories and skills', () => {
    const tree = fixtureContentTree()
    const stories = tree['profiles/frontend/stories.json'] as { items: Record<string, { outcome?: string }> }
    delete stories.items['fixture-story']!.outcome
    const skills = tree['profiles/frontend/skills.json'] as { items: Record<string, { name?: string }> }
    delete skills.items['fixture-skill']!.name
    expect(() => resolveWith(PRODUCTION, 'production', tree)).toThrow(
      /"fixture-story" is missing outcome.*"fixture-skill" is missing name/,
    )
  })

  it('requires the hero lines to match the job title', () => {
    const tree = fixtureContentTree()
    ;(tree['profiles/frontend/profile.json'] as { jobTitle: string }).jobTitle = 'Staff Engineer'
    expect(() => resolveWith(PRODUCTION, 'production', tree)).toThrow(/hero lines .* do not match .*jobTitle/)
  })

  it('rejects a manifest-only scaffold (the shape of the real fullstack draft)', () => {
    const tree = fixtureContentTree()
    for (const key of Object.keys(tree)) if (key.startsWith('profiles/fullstack/')) delete tree[key]
    tree['profiles/fullstack/profile.json'] = { id: 'fullstack', status: 'draft' }
    expect(() => resolveWith({ VITE_PORTFOLIO_PROFILE: 'fullstack' }, 'development', tree)).toThrow(/incomplete/)
  })
})

describe('PORTFOLIO_SITE_URL (canonical production origin)', () => {
  it('is the only source of the domain, normalized to a bare origin', () => {
    expect(resolveSiteUrl({})).toBeNull()
    expect(resolveSiteUrl({ PORTFOLIO_SITE_URL: '  ' })).toBeNull()
    expect(resolveSiteUrl({ PORTFOLIO_SITE_URL: ' https://Fixture.Example/ ' })).toBe(FIXTURE_ORIGIN)
    expect(resolveWith(PRODUCTION).site.siteUrl).toBe(FIXTURE_ORIGIN)
    expect(() => resolveWith({ ...PRODUCTION, PORTFOLIO_SITE_URL: 'https://fixture.example/en' })).toThrow(
      /PORTFOLIO_SITE_URL must be an origin/,
    )
    expect(() => resolveWith({ ...PRODUCTION, PORTFOLIO_SITE_URL: 'http://fixture.example' })).toThrow(/https/)
  })

  it('never derives the canonical origin from a Vercel deployment URL', () => {
    const profile = resolveWith({ VERCEL_ENV: 'preview', VERCEL_URL: 'portfolio-git-x.vercel.app' })
    expect(profile.site.siteUrl).toBeNull()
    // A preview build with the production origin keeps the production canonical but stays noindex.
    const preview = resolveWith({ VERCEL_ENV: 'preview', VERCEL_URL: 'portfolio-git-x.vercel.app', ...FIXTURE_SITE_ENV })
    expect(preview.site.siteUrl).toBe(FIXTURE_ORIGIN)
    expect(preview.indexable).toBe(false)
  })

  it('rejects a leftover site.json "siteUrl" (one source of truth)', () => {
    const tree = fixtureContentTree()
    tree['en/site.json'] = { name: 'Fixture Person', siteUrl: FIXTURE_ORIGIN, locale: 'en_US', portrait: null }
    expect(() => resolveWith(PRODUCTION, 'production', tree)).toThrow(/set PORTFOLIO_SITE_URL instead/)
  })
})

describe('resume URLs', () => {
  it('accepts Google Drive share links and keeps them intact', () => {
    const share = 'https://drive.google.com/file/d/FIXTURE_ID/view?usp=sharing'
    expect(resolveResumeUrl('frontend', { VITE_FRONTEND_RESUME_URL: share })).toBe(share)
    expect(resolveResumeUrl('frontend', { VITE_FRONTEND_RESUME_URL: '  ' })).toBe('')
  })

  it.each([
    'https://drive.google.com/uc?export=download&id=FIXTURE_ID',
    'https://drive.usercontent.google.com/download?id=FIXTURE_ID',
  ])('rejects the forced-download Drive link %s', (value) => {
    expect(() => resolveResumeUrl('frontend', { VITE_FRONTEND_RESUME_URL: value })).toThrow(/share link/)
  })
})
