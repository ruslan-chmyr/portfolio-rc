/**
 * TEST FIXTURES ONLY — fictional content for profile resolution tests.
 * Never imported by application code, so it is never bundled or published.
 */
import { SKILL_CATALOG } from '../../../features/skills/model/skillCatalog'
import type { PortfolioProfileId, PortfolioProfileStatus, ProfileContentSource } from '../profileConfig'

/** Appears only in the alternate (fullstack) fixture profile's copy and assets. */
export const FIXTURE_ALT_MARKER = 'FIXTURE-ALTERNATE-PROFILE'
export const FIXTURE_ORIGIN = 'https://fixture.example'
/** Fictional production origin, passed like the real `PORTFOLIO_SITE_URL`. */
export const FIXTURE_SITE_ENV = { PORTFOLIO_SITE_URL: FIXTURE_ORIGIN } as const

type Tree = Record<string, unknown>

const shared = (): Tree => ({
  'en/site.json': { name: 'Fixture Person', locale: 'en_US', portrait: '/fixture-portrait.webp' },
  'en/contact.json': {
    description: 'Fixture contact description.',
    email: 'fixture@fixture.example',
    socials: { github: { label: 'GitHub', href: 'https://github.com/fixture' } },
    links: { externalLabel: '{label} (opens in a new tab)' },
  },
  'en/navigation.json': {
    sections: {
      about: { number: '01', title: 'About' },
      expertise: { number: '02', title: 'Skills' },
      experience: { number: '03', title: 'Experience' },
      projects: { number: '04', title: 'Projects' },
      contact: { number: '05', title: 'Contact' },
    },
    links: { contact: 'Contact', resume: 'Resume' },
  },
  'en/footer.json': { copyright: '© Fixture Person' },
  'en/experience.json': {
    heading: { title: 'Experience', lede: 'Fixture experience lede.' },
    card: { tagsLabel: 'Technologies' },
    entries: [
      { id: 'fixture-co', year: '2024', dateTime: '2024-01', period: 'Jan 2024 – Present', role: 'Fixture Role', organization: 'Fixture Co' },
    ],
  },
  'en/projects/index.json': {
    fields: {
      overview: 'Overview',
      role: 'My role',
      challenge: 'Challenge',
      contributions: 'Key contributions',
      technologies: 'Technologies',
      confidentiality: 'Confidentiality',
    },
  },
  'en/projects/fixture-project.json': {
    title: 'Fixture Project',
    category: 'Fixture category',
    technologies: ['Fixture Tech'],
    images: { cover: { src: '/fixture.webp', alt: 'Fixture image' } },
  },
  'en/projects/fixture-second.json': {
    title: 'Second Fixture Project',
    category: 'Second category',
    technologies: ['Second Tech'],
    images: { cover: { src: '/fixture-2.webp', alt: 'Second fixture image' } },
    confidentiality: 'Fixture NDA notice.',
  },
})

/** A complete profile; `label` is woven into every profile-specific string. */
export function fixtureProfile(
  id: PortfolioProfileId,
  options: { status?: PortfolioProfileStatus; label: string; order: string[]; ogImage?: boolean },
): Tree {
  const { label, order } = options
  const dir = `profiles/${id}`
  const jobTitle = `Senior ${label} Engineer`
  return {
    [`${dir}/profile.json`]: {
      id,
      status: options.status ?? 'published',
      jobTitle,
      seo: {
        title: `Fixture Person — ${jobTitle}`,
        description: `${label} fixture description.`,
        openGraph: {
          title: `Fixture Person — ${jobTitle}`,
          description: `${label} fixture social description.`,
          type: 'website',
          image: options.ogImage === false
            ? null
            : { file: 'og-image.png', alt: `${label} fixture preview`, width: 1200, height: 630 },
        },
        twitter: { card: 'summary_large_image' },
      },
      structuredData: { knowsAbout: [`${label} Fixtures`] },
    },
    [`${dir}/about.json`]: {
      heroLines: { lineOne: 'Senior', lineTwo: label, lineThree: 'Engineer' },
      greeting: { text: 'Hi, fixture', emoji: '👋' },
      intro: { lead: `${label} fixture lead.`, detail: `${label} fixture detail.` },
      expertise: { primary: `${label} primary expertise`, secondary: `${label} secondary expertise` },
      portrait: { alt: 'Fixture Person', caption: 'Fixture portrait' },
      scrollLabel: 'Scroll',
    },
    [`${dir}/intro.json`]: { caption: { separator: '·', segments: ['Fixture', label] }, scrollHint: { words: ['Scroll'] } },
    [`${dir}/skills.json`]: {
      groups: { core: 'Core' },
      categories: {
        groupLabel: 'Boards',
        boards: { fe: { label: 'FE', ariaLabel: 'FE board', title: `${label} Board` } },
      },
      items: {
        'fixture-skill': { name: `${label} Skill`, shortLabel: 'FS', description: `${label} skill description.` },
        // Copy for every key on the FE board, as a real profile has.
        ...Object.fromEntries(
          SKILL_CATALOG.fe.map((key) => [
            key.id,
            { name: `${label} ${key.id}`, shortLabel: key.id.slice(0, 4), description: `${label} ${key.id} description.` },
          ]),
        ),
      },
    },
    [`${dir}/stories.json`]: {
      panel: { ariaLabel: 'Engineering stories' },
      detail: { sections: { challenge: 'Challenge', approach: 'Engineering Decision', outcome: 'Outcome' } },
      categoryLabels: { fe: 'Frontend' },
      items: {
        'fixture-story': {
          title: `${label} Story`,
          subtitle: 'Story subtitle',
          challenge: 'Story challenge.',
          approach: 'Story approach.',
          outcome: 'Story outcome.',
        },
      },
    },
    [`${dir}/experience.json`]: {
      entries: { 'fixture-co': { summary: `${label} fixture summary.`, tags: [`${label} Tag`] } },
    },
    [`${dir}/projects.json`]: {
      order,
      studies: Object.fromEntries(
        order.map((projectId) => [
          projectId,
          { subtitle: `${label} subtitle`, overview: `${label} overview.`, role: `${label} role.`, contributions: [`${label} contribution.`] },
        ]),
      ),
    },
    [`${dir}/assets/og-image.png`]: `${label}-og-bytes`,
  }
}

/**
 * Shared facts plus two complete profiles: `frontend` (published) and an
 * alternate `fullstack` whose every string carries `FIXTURE_ALT_MARKER`.
 */
export function fixtureContentTree(options: { fullstackStatus?: PortfolioProfileStatus } = {}): Tree {
  return {
    ...shared(),
    ...fixtureProfile('frontend', { label: 'Frontend', order: ['fixture-project', 'fixture-second'] }),
    ...fixtureProfile('fullstack', {
      label: FIXTURE_ALT_MARKER,
      order: ['fixture-second'],
      status: options.fullstackStatus ?? 'draft',
    }),
  }
}

export function memorySource(tree: Tree): ProfileContentSource {
  return {
    exists: (path) => Object.hasOwn(tree, path),
    readJson: (path) => (Object.hasOwn(tree, path) ? structuredClone(tree[path]) : undefined),
    // Deterministic stand-in for a content hash.
    hash: (path) => String(JSON.stringify(tree[path]).length).padStart(6, '0'),
  }
}
