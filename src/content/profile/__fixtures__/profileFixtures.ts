/**
 * TEST FIXTURES ONLY — fictional content for profile resolution tests.
 * Never imported by application code, so it is never bundled or published.
 */
import type { ProfileContentSource } from '../profileConfig'

export const FIXTURE_DRAFT_MARKER = 'FIXTURE-DRAFT-CONTENT-DO-NOT-PUBLISH'

const sharedExperience = {
  heading: { title: 'Fixture Experience', lede: 'Fixture lede' },
  card: { tagsLabel: 'Fixture tags' },
  entries: [
    { id: 'fixture-co', year: '2024', dateTime: '2024-01', period: '2024 – Present', role: 'Fixture Role', organization: 'Fixture Co' },
  ],
}

const completeProfile = (id: 'frontend' | 'fullstack', status: 'published' | 'draft', label: string) => ({
  [`profiles/${id}/profile.json`]: {
    id,
    status,
    jobTitle: `${label} Engineer`,
    resume: 'resume.pdf',
    seo: {
      title: `Fixture Person — ${label} Engineer`,
      description: `${label} fixture description.`,
      openGraph: {
        title: `Fixture Person — ${label} Engineer`,
        description: `${label} fixture social description.`,
        type: 'website',
        image: { file: 'og-image.png', alt: `${label} fixture preview`, width: 1200, height: 630 },
      },
      twitter: { card: 'summary_large_image' },
    },
    structuredData: { knowsAbout: [`${label} Fixtures`] },
  },
  [`profiles/${id}/about.json`]: {
    heroWords: { senior: 'Fixture', frontend: label, engineer: 'Engineer' },
    intro: { lead: `${label} fixture lead.`, detail: `${label} fixture detail.` },
  },
  [`profiles/${id}/intro.json`]: {},
  [`profiles/${id}/skills.json`]: {},
  [`profiles/${id}/stories.json`]: {},
  [`profiles/${id}/experience.json`]: {
    entries: { 'fixture-co': { summary: `${label} fixture summary.`, tags: ['Fixture'] } },
  },
  [`profiles/${id}/projects.json`]: {
    coverYears: '2024 — 2026',
    order: ['fixture-project'],
    studies: {
      'fixture-project': { subtitle: `${label} subtitle`, overview: 'Overview', role: 'Role', contributions: ['One'] },
    },
  },
})

/** A content tree with a published `frontend` and a complete but draft `fullstack`. */
export function fixtureContentTree(): Record<string, unknown> {
  return {
    'en/site.json': { name: 'Fixture Person', siteUrl: 'https://fixture.example' },
    'en/contact.json': { socials: { github: { href: 'https://github.com/fixture' } } },
    'en/experience.json': sharedExperience,
    'en/projects/fixture-project.json': { title: 'Fixture Project' },
    ...completeProfile('frontend', 'published', 'Frontend'),
    ...completeProfile('fullstack', 'draft', FIXTURE_DRAFT_MARKER),
    // Binary assets are represented by their presence.
    'profiles/frontend/assets/resume.pdf': 'frontend-resume',
    'profiles/frontend/assets/og-image.png': 'frontend-og',
    'profiles/fullstack/assets/resume.pdf': FIXTURE_DRAFT_MARKER,
    'profiles/fullstack/assets/og-image.png': FIXTURE_DRAFT_MARKER,
  }
}

export function memorySource(tree: Record<string, unknown>): ProfileContentSource {
  return {
    exists: (path) => Object.hasOwn(tree, path),
    readJson: (path) => (Object.hasOwn(tree, path) ? structuredClone(tree[path]) : undefined),
  }
}
