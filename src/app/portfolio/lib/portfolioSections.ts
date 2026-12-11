import { navigationContent } from '../../../content'

export type PortfolioSectionId =
  | 'intro'
  | 'about'
  | 'expertise'
  | 'experience'
  | 'projects'
  | 'contact'

export type PortfolioSectionEntry = {
  id: Exclude<PortfolioSectionId, 'intro'>
  number: string
  title: string
  /** DOM id used for scroll targets (About uses heading id). */
  targetId: string
}

export type PortfolioNavMode = 'intro' | 'standard' | 'compact' | 'rail'

/**
 * Skills, Experience and Projects use the left editorial rail on desktop.
 * About (until Skills fully covers it) and Contact keep the horizontal chrome.
 */
export const PORTFOLIO_RAIL_SECTIONS: ReadonlySet<PortfolioSectionId> = new Set([
  'expertise',
  'experience',
  'projects',
])


const SECTION_COPY = navigationContent.sections

export const PORTFOLIO_CURRENT_SECTION: PortfolioSectionEntry = {
  id: 'about',
  ...SECTION_COPY.about,
  targetId: 'about-heading',
}

export function formatPortfolioSectionLabel(number: string, title: string) {
  return `${number} / ${title}`
}

/** Rows below 01 / About — single source of truth for editorial numbering. */
export const PORTFOLIO_FOLLOWING_SECTIONS: PortfolioSectionEntry[] = [
  { id: 'expertise', ...SECTION_COPY.expertise, targetId: 'expertise' },
  { id: 'experience', ...SECTION_COPY.experience, targetId: 'experience' },
  { id: 'projects', ...SECTION_COPY.projects, targetId: 'projects' },
  { id: 'contact', ...SECTION_COPY.contact, targetId: 'contact' },
]

/** Navigable portfolio sections in document order (excludes intro). */
export const PORTFOLIO_NAV_SECTIONS: readonly PortfolioSectionEntry[] = [
  PORTFOLIO_CURRENT_SECTION,
  ...PORTFOLIO_FOLLOWING_SECTIONS,
]

export const PORTFOLIO_COMPACT_MAX_WIDTH_PX = 860

/**
 * Always-dark immersive scenes that prefer compact chrome and light-on-dark
 * marks. Skills is not listed: it follows the portfolio surface (theme-aware).
 */
export const PORTFOLIO_IMMERSIVE_SECTIONS: ReadonlySet<PortfolioSectionId> =
  new Set(['projects'])

export function findPortfolioSection(
  id: PortfolioSectionId,
): PortfolioSectionEntry | undefined {
  return PORTFOLIO_NAV_SECTIONS.find((section) => section.id === id)
}
