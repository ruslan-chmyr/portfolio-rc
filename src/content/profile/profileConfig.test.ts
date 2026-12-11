import { describe, expect, it } from 'vitest'
import { fixtureContentTree, memorySource } from './__fixtures__/profileFixtures'
import {
  DEFAULT_PORTFOLIO_PROFILE,
  parseProfileId,
  ProfileConfigError,
  resolvePortfolioProfile,
  toRuntimeProfile,
} from './profileConfig'

const resolveWith = (
  requested: string | undefined,
  mode = 'production',
  tree: Record<string, unknown> = fixtureContentTree(),
) => resolvePortfolioProfile({ requested, mode, source: memorySource(tree) })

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

describe('resolvePortfolioProfile', () => {
  it('resolves the default profile as indexable in production', () => {
    const profile = resolveWith(undefined)
    expect(profile.id).toBe('frontend')
    expect(profile.indexable).toBe(true)
    expect(profile.manifest.jobTitle).toBe('Frontend Engineer')
  })

  it('resolves profile assets to stable public paths', () => {
    const profile = resolveWith('frontend')
    expect(profile.resumeUrl).toBe('/resume.pdf')
    expect(profile.ogImagePath).toBe('/og-image.png')
    expect(profile.assets).toEqual({
      resume: 'profiles/frontend/assets/resume.pdf',
      ogImage: 'profiles/frontend/assets/og-image.png',
    })
    expect(toRuntimeProfile(profile)).toEqual({ id: 'frontend', indexable: true, resumeUrl: '/resume.pdf' })
  })

  it('refuses a draft profile in a production build', () => {
    expect(() => resolveWith('fullstack')).toThrow(/draft and cannot be built for production/)
  })

  it('allows a draft profile outside production, but never indexable', () => {
    const profile = resolveWith('fullstack', 'preview')
    expect(profile.id).toBe('fullstack')
    expect(profile.indexable).toBe(false)
    expect(resolveWith('frontend', 'development').indexable).toBe(false)
  })

  it('rejects an incomplete profile, naming what is missing', () => {
    const tree = fixtureContentTree()
    delete tree['profiles/frontend/skills.json']
    ;(tree['profiles/frontend/profile.json'] as { jobTitle?: string }).jobTitle = ''
    expect(() => resolveWith('frontend', 'production', tree)).toThrow(
      /incomplete .*missing files: skills\.json; profile\.json missing: jobTitle/,
    )
  })

  it('rejects a profile without a manifest (the unpublished fullstack scaffold shape)', () => {
    const tree = fixtureContentTree()
    tree['profiles/fullstack/profile.json'] = { id: 'fullstack', status: 'draft' }
    expect(() => resolveWith('fullstack', 'development', tree)).toThrow(/incomplete/)
    delete tree['profiles/fullstack/profile.json']
    expect(() => resolveWith('fullstack', 'development', tree)).toThrow(/profile\.json is missing/)
  })

  it('rejects overrides that do not match shared facts', () => {
    const tree = fixtureContentTree()
    tree['profiles/frontend/experience.json'] = { entries: { unknown: { summary: 'x', tags: [] } } }
    ;(tree['profiles/frontend/projects.json'] as { order: string[] }).order = ['missing-project']
    expect(() => resolveWith('frontend', 'production', tree)).toThrow(
      /no summary for entry "fixture-co".*unknown entry "unknown".*"missing-project", which has no shared facts/,
    )
  })

  it('rejects declared assets that do not exist', () => {
    const tree = fixtureContentTree()
    delete tree['profiles/frontend/assets/resume.pdf']
    expect(() => resolveWith('frontend', 'production', tree)).toThrow(/assets\/resume\.pdf does not exist/)
  })

  it('validates the shared site URL', () => {
    const tree = fixtureContentTree()
    tree['en/site.json'] = { name: 'Fixture Person', siteUrl: 'http://fixture.example/path' }
    expect(() => resolveWith('frontend', 'production', tree)).toThrow(/https origin/)
  })
})
