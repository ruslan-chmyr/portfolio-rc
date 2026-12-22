import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { build } from 'vite'
import { portfolioProfile } from '../../../config/portfolioProfilePlugin'
import { FIXTURE_ALT_MARKER, FIXTURE_ORIGIN, FIXTURE_SITE_ENV, fixtureContentTree } from './__fixtures__/profileFixtures'

/** Real Vite builds of a throwaway fixture project (never the repo's dist/). */
const roots: string[] = []
afterAll(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

const ENV_KEYS = [
  'VITE_PORTFOLIO_PROFILE',
  'PORTFOLIO_DEPLOYMENT',
  'VERCEL_ENV',
  'PORTFOLIO_SITE_URL',
  'VITE_FRONTEND_RESUME_URL',
  'VITE_FULLSTACK_RESUME_URL',
  'VITE_ANALYTICS_ENABLED',
  'VITE_UMAMI_WEBSITE_ID',
  'VITE_UMAMI_SCRIPT_URL',
  'VITE_ANALYTICS_ALLOW_NON_PRODUCTION',
  'VITE_ANALYTICS_CONSENT_MODE',
  'VITE_SPEED_INSIGHTS_ENABLED',
]

function fixtureProject(fullstackStatus: 'draft' | 'published'): string {
  const root = mkdtempSync(join(tmpdir(), 'portfolio-profile-fixture-'))
  roots.push(root)
  for (const [path, value] of Object.entries(fixtureContentTree({ fullstackStatus }))) {
    const file = join(root, 'src/content', path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value))
  }
  writeFileSync(
    join(root, 'index.html'),
    '<html><head><title>%CONTENT_TITLE%</title><!-- %CONTENT_META% --></head>' +
      '<body><div id="root"><!-- %CONTENT_PRERENDER% --></div><script type="module" src="/main.js"></script></body></html>',
  )
  writeFileSync(
    join(root, 'main.js'),
    "import about from '@profile/about.json'\ndocument.title = about.intro.lead + JSON.stringify(__PORTFOLIO_PROFILE__) + JSON.stringify(__PORTFOLIO_ANALYTICS__)\n",
  )
  return root
}

async function buildFixture(
  env: Record<string, string>,
  options: { mode?: string; fullstackStatus?: 'draft' | 'published' } = {},
) {
  const root = fixtureProject(options.fullstackStatus ?? 'draft')
  const previous = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]))
  for (const key of ENV_KEYS) delete process.env[key]
  Object.assign(process.env, env)
  try {
    await build({
      root,
      mode: options.mode ?? 'production',
      configFile: false,
      logLevel: 'silent',
      plugins: [portfolioProfile({ root })],
      build: { outDir: join(root, 'dist') },
    })
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
  const dist = join(root, 'dist')
  const list = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? list(join(dir, n)) : [join(dir, n)]))
  const files = list(dist).map((f) => f.slice(dist.length + 1)).sort()
  const read = (f: string) => readFileSync(join(dist, f), 'utf8')
  return { files, read, all: files.map(read).join('\n') }
}

const PRODUCTION = { PORTFOLIO_DEPLOYMENT: 'production', ...FIXTURE_SITE_ENV }

describe('profile builds (fixture project)', () => {
  it('production deployment: indexable, active profile only, hashed OG image, sitemap', async () => {
    const out = await buildFixture({ ...PRODUCTION, VITE_FRONTEND_RESUME_URL: 'https://example.com/frontend-resume' })
    const html = out.read('index.html')
    const og = out.files.find((f) => /^og\/frontend-\w+\.png$/.test(f))
    expect(og).toBeDefined()
    expect(out.read(og!)).toBe('Frontend-og-bytes')
    expect(out.files).toEqual(expect.arrayContaining(['index.html', 'robots.txt', 'sitemap.xml']))
    expect(out.files.some((f) => f.endsWith('.pdf'))).toBe(false)

    expect(html).toContain('<title>Fixture Person — Senior Frontend Engineer</title>')
    expect(html).toContain(`<meta property="og:image" content="${FIXTURE_ORIGIN}/${og}" />`)
    expect(html).toContain(`<link rel="canonical" href="${FIXTURE_ORIGIN}/" />`)
    expect(html).not.toContain('noindex')
    // Semantic fallback in the HTML itself, with the same resume URL as the runtime constant.
    expect(html).toContain('<main class="portfolio-fallback" data-portfolio-fallback>')
    expect(html).toContain('href="https://example.com/frontend-resume" target="_blank"')
    const bundle = out.files.filter((f) => f.endsWith('.js')).map(out.read).join('\n')
    expect(bundle).toContain('https://example.com/frontend-resume')
    // Nothing from the inactive (draft) profile.
    expect(out.all).not.toContain(FIXTURE_ALT_MARKER)
  }, 30_000)

  it('Vercel preview deployment: noindex, no sitemap, crawl still allowed', async () => {
    const out = await buildFixture({ VERCEL_ENV: 'preview' })
    expect(out.read('index.html')).toContain('<meta name="robots" content="noindex, nofollow" />')
    expect(out.files).not.toContain('sitemap.xml')
    expect(out.read('robots.txt')).toBe('User-agent: *\nAllow: /\n')
  }, 30_000)

  it('local build without a deployment signal: noindex', async () => {
    const out = await buildFixture({})
    expect(out.read('index.html')).toContain('noindex')
  }, 30_000)

  it('fails a production deployment of a draft profile', async () => {
    await expect(buildFixture({ ...PRODUCTION, VITE_PORTFOLIO_PROFILE: 'fullstack' })).rejects.toThrow(
      /draft and cannot be built for production/,
    )
  }, 30_000)

  it('previews a draft profile noindex in a preview deployment', async () => {
    const out = await buildFixture({ VITE_PORTFOLIO_PROFILE: 'fullstack', VERCEL_ENV: 'preview' })
    expect(out.read('index.html')).toContain('noindex')
    expect(out.read('index.html')).toContain(FIXTURE_ALT_MARKER)
  }, 30_000)

  it('switches selection, content, metadata and resume consistently for an alternate profile', async () => {
    const out = await buildFixture(
      {
        ...PRODUCTION,
        VITE_PORTFOLIO_PROFILE: 'fullstack',
        VITE_FRONTEND_RESUME_URL: 'https://example.com/frontend-resume',
        VITE_FULLSTACK_RESUME_URL: 'https://example.com/fullstack-resume',
      },
      { fullstackStatus: 'published' },
    )
    const html = out.read('index.html')
    const jobTitle = `Senior ${FIXTURE_ALT_MARKER} Engineer`
    expect(html).toContain(`<title>Fixture Person — ${jobTitle}</title>`)
    expect(html).toContain(`"jobTitle":"${jobTitle}"`)
    expect(html).toContain(`<h1>Fixture Person — ${jobTitle}</h1>`)
    expect(html).toContain('<h3>Second Fixture Project</h3>')
    expect(html).not.toContain('<h3>Fixture Project</h3>')
    expect(out.files.some((f) => /^og\/fullstack-\w+\.png$/.test(f))).toBe(true)
    expect(out.files.some((f) => f.startsWith('og/frontend-'))).toBe(false)
    expect(out.all).toContain('https://example.com/fullstack-resume')
    expect(out.all).not.toContain('https://example.com/frontend-resume')
    expect(out.all).not.toContain('Frontend fixture')
    // Identity is stable across profiles.
    expect(html).toContain(`<link rel="canonical" href="${FIXTURE_ORIGIN}/" />`)
    expect(html).toContain(`"@id":"${FIXTURE_ORIGIN}/#person"`)
  }, 30_000)

  describe('analytics configuration', () => {
    const UMAMI = {
      VITE_ANALYTICS_ENABLED: 'true',
      VITE_UMAMI_WEBSITE_ID: '3f8a1c2e-4b5d-4e6f-8a9b-0c1d2e3f4a5b',
      VITE_UMAMI_SCRIPT_URL: 'https://analytics.example.test/script.js',
    }

    it('production deployment: inlines the Umami config restricted to the site host', async () => {
      const out = await buildFixture({ ...PRODUCTION, ...UMAMI })
      // Vite inlines the define as an object literal.
      expect(out.all).toContain('3f8a1c2e-4b5d-4e6f-8a9b-0c1d2e3f4a5b')
      expect(out.all).toContain('https://analytics.example.test/script.js')
      expect(out.all).toMatch(/domains:\[`fixture\.example`\]|domains:\["fixture\.example"\]/)
    }, 30_000)

    it('preview deployment: analytics stays off without the explicit opt-in', async () => {
      const out = await buildFixture({ VERCEL_ENV: 'preview', ...FIXTURE_SITE_ENV, ...UMAMI })
      expect(out.all).not.toContain('3f8a1c2e-4b5d-4e6f-8a9b-0c1d2e3f4a5b')
      expect(out.all).not.toContain('https://analytics.example.test/script.js')
    }, 30_000)

    it('a malformed website id stops the build', async () => {
      await expect(buildFixture({ ...PRODUCTION, ...UMAMI, VITE_UMAMI_WEBSITE_ID: 'abc' })).rejects.toThrow(
        /VITE_UMAMI_WEBSITE_ID/,
      )
    }, 30_000)
  })
})
