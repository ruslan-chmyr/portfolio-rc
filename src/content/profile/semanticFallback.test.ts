import { describe, expect, it } from 'vitest'
import { readFallbackContent } from '../../../config/portfolioProfilePlugin'
import { FIXTURE_ALT_MARKER, fixtureContentTree, memorySource } from './__fixtures__/profileFixtures'
import { resolvePortfolioProfile } from './profileConfig'
import { renderSemanticFallback, SEMANTIC_FALLBACK_STYLE } from './semanticFallback'

const source = memorySource(fixtureContentTree({ fullstackStatus: 'published' }))
const render = (env: Record<string, string>) => {
  const profile = resolvePortfolioProfile({ env: { PORTFOLIO_DEPLOYMENT: 'production', PORTFOLIO_SITE_URL: 'https://fixture.example', ...env }, mode: 'production', source })
  return renderSemanticFallback(readFallbackContent(profile, source))
}

describe('semantic fallback', () => {
  const html = render({ VITE_FRONTEND_RESUME_URL: 'https://example.com/resume' })

  it('contains identity, About, Skills, Stories, Experience, Projects and Contact', () => {
    expect(html).toContain('<h1>Fixture Person — Senior Frontend Engineer</h1>')
    for (const heading of ['About', 'Skills', 'Engineering stories', 'Experience', 'Projects', 'Contact']) {
      expect(html).toMatch(new RegExp(`<h2 id="fallback-[a-z]+">${heading}</h2>`))
    }
    expect(html).toContain('Frontend fixture lead.')
    // Skills grouped by the profile's boards, with the keyboard's copy.
    expect(html).toContain('<h3>Frontend Board</h3><dl><dt>Frontend typescript</dt><dd>Frontend typescript description.</dd>')
    // Copy for a skill on no board is not rendered.
    expect(html).not.toContain('Frontend Skill')
    expect(html).toContain('<h3>Frontend Story</h3>')
    expect(html).toContain('<h3>Fixture Role · Fixture Co</h3>')
    expect(html).toContain('<time datetime="2024-01">Jan 2024 – Present</time>')
    expect(html).toContain('Frontend fixture summary.')
  })

  it('lists the selected case studies in profile order with shared facts', () => {
    const first = html.indexOf('<h3>Fixture Project</h3>')
    const second = html.indexOf('<h3>Second Fixture Project</h3>')
    expect(first).toBeGreaterThan(-1)
    expect(second).toBeGreaterThan(first)
    expect(html).toContain('Frontend contribution.')
    expect(html).toContain('Fixture NDA notice.')
  })

  it('links resume and socials as accessible new-tab anchors', () => {
    expect(html).toContain(
      '<a href="https://example.com/resume" target="_blank" rel="noopener noreferrer" aria-label="Resume (opens in a new tab)">Resume</a>',
    )
    expect(html).toContain('aria-label="GitHub (opens in a new tab)"')
    expect(html).toContain('<a href="mailto:fixture@fixture.example">')
  })

  it('omits the resume link when the profile has no resume URL', () => {
    expect(render({})).not.toContain('>Resume<')
  })

  it('renders the active profile only', () => {
    const alternate = render({ VITE_PORTFOLIO_PROFILE: 'fullstack' })
    expect(alternate).toContain(`Senior ${FIXTURE_ALT_MARKER} Engineer`)
    expect(alternate).toContain('<h3>Second Fixture Project</h3>')
    expect(alternate).not.toContain('<h3>Fixture Project</h3>')
    expect(alternate).not.toContain('Frontend fixture')
  })

  it('is visible without JavaScript and hidden only behind the has-js flag', () => {
    expect(SEMANTIC_FALLBACK_STYLE).toContain('html.has-js .portfolio-fallback { display: none; }')
    const otherRules = SEMANTIC_FALLBACK_STYLE.replace('html.has-js .portfolio-fallback { display: none; }', '')
    expect(otherRules).not.toMatch(/display:\s*none|visibility:\s*hidden|clip|(width|height):\s*1px/)
  })
})
