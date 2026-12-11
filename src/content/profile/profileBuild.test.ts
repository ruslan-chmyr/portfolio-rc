import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { build } from 'vite'
import { portfolioProfile } from '../../../config/portfolioProfilePlugin'
import { FIXTURE_DRAFT_MARKER, fixtureContentTree } from './__fixtures__/profileFixtures'

/** Real Vite builds of a throwaway fixture project (never the repo's dist/). */
const roots: string[] = []
afterAll(() => roots.forEach((root) => rmSync(root, { recursive: true, force: true })))

function fixtureProject(): string {
  const root = mkdtempSync(join(tmpdir(), 'portfolio-profile-fixture-'))
  roots.push(root)
  for (const [path, value] of Object.entries(fixtureContentTree())) {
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
    "import about from '@profile/about.json'\ndocument.title = about.intro.lead + JSON.stringify(__PORTFOLIO_PROFILE__)\n",
  )
  return root
}

async function buildFixture(profile: string, mode = 'production') {
  const root = fixtureProject()
  const previous = process.env.VITE_PORTFOLIO_PROFILE
  process.env.VITE_PORTFOLIO_PROFILE = profile
  try {
    await build({
      root,
      mode,
      configFile: false,
      logLevel: 'silent',
      plugins: [portfolioProfile({ root })],
      build: { outDir: join(root, 'dist') },
    })
  } finally {
    if (previous === undefined) delete process.env.VITE_PORTFOLIO_PROFILE
    else process.env.VITE_PORTFOLIO_PROFILE = previous
  }
  const dist = join(root, 'dist')
  const list = (dir: string): string[] =>
    readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? list(join(dir, n)) : [join(dir, n)]))
  const files = list(dist).map((f) => f.slice(dist.length + 1)).sort()
  const read = (f: string) => readFileSync(join(dist, f), 'utf8')
  return { files, read, all: files.map(read).join('\n') }
}

describe('profile production build (fixture project)', () => {
  it('publishes only the active profile and its assets', async () => {
    const out = await buildFixture('frontend')
    expect(out.files).toEqual(expect.arrayContaining(['index.html', 'resume.pdf', 'og-image.png', 'robots.txt', 'sitemap.xml']))
    expect(out.read('resume.pdf')).toBe('frontend-resume')
    expect(out.all).toContain('Frontend fixture lead.')
    expect(out.all).not.toContain(FIXTURE_DRAFT_MARKER)

    const html = out.read('index.html')
    expect(html).toContain('<title>Fixture Person — Frontend Engineer</title>')
    expect(html).toContain('<meta property="og:image" content="https://fixture.example/og-image.png" />')
    expect(html).toContain('"jobTitle":"Frontend Engineer"')
    expect(html).toContain('<h1>Fixture Person — Frontend Engineer</h1>')
    expect(html).not.toContain('noindex')
  }, 30_000)

  it('fails a production build of a draft profile', async () => {
    await expect(buildFixture('fullstack')).rejects.toThrow(/draft and cannot be built for production/)
  }, 30_000)

  it('builds a draft profile preview as noindex with identical robots.txt', async () => {
    const preview = await buildFixture('fullstack', 'preview')
    const published = await buildFixture('frontend')
    expect(preview.read('index.html')).toContain('<meta name="robots" content="noindex, nofollow" />')
    expect(preview.read('robots.txt')).toBe(published.read('robots.txt'))
    expect(preview.all).not.toContain('Frontend fixture lead.')
  }, 30_000)
})
