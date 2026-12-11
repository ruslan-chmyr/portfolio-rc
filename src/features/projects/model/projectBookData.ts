import {
  projectCaseStudies,
  projectSelection,
  type ProjectCaseStudyContent,
} from '../../../content'

/**
 * Every known commercial case study. Ids are stable: they key the shared
 * facts (src/content/en/projects/<id>.json), profile copy, accents, texture
 * cache and tests. Which ones the book shows, and in what order, is chosen
 * by the active profile (`PROJECT_BOOK_ORDER`).
 */
export const PROJECT_IDS = [
  'angelbe',
  'revealio',
  'alty',
  'gamification-widgets',
  'igaming-backoffice',
] as const

export type ProjectId = (typeof PROJECT_IDS)[number]

/** Book order from the active profile's `projects.json`. */
export const PROJECT_BOOK_ORDER: readonly ProjectId[] = projectSelection

function caseStudyFor(id: ProjectId): ProjectCaseStudyContent {
  const study = projectCaseStudies[id]
  if (!study) throw new Error(`[portfolio content] Project "${id}" is not selected by the active profile.`)
  return study
}

/** Display order of images on the visual page; `cover` is dominant. */
export const PROJECT_IMAGE_ROLES = ['cover', 'product', 'engineering'] as const

export type ProjectImageRole = (typeof PROJECT_IMAGE_ROLES)[number]

/** Per-project presentation config (not copy). */
const PROJECT_ACCENTS: Record<ProjectId, string> = {
  angelbe: '#2f6b1f',
  revealio: '#5b3fd0',
  alty: '#d9560f',
  'gamification-widgets': '#2a4fd6',
  'igaming-backoffice': '#14628a',
}

export type ProjectBookImage = {
  role: ProjectImageRole
  src: string
  alt: string
}

/**
 * Book-facing case study. Optional fields are omitted from pages when empty,
 * so missing copy never produces placeholder text.
 */
export type ProjectBookEntry = {
  id: string
  /** Zero-padded position, e.g. `01`. */
  number: string
  /** Zero-padded project count, e.g. `05`. */
  total: string
  title: string
  subtitle: string
  category: string
  overview: string
  role: string
  challenge?: string
  contributions: readonly string[]
  technologies: readonly string[]
  /** Cover first, then supporting images in `PROJECT_IMAGE_ROLES` order. */
  images: readonly ProjectBookImage[]
  /** Subtitle / rule accent painted on the case-study page. */
  accent: string
  confidentiality?: string
  links?: readonly { label: string; href: string }[]
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

function orderedImages(
  images: ProjectCaseStudyContent['images'],
): ProjectBookImage[] {
  return PROJECT_IMAGE_ROLES.flatMap((role) => {
    const image = images[role]
    return image ? [{ role, ...image }] : []
  })
}

export function toProjectBookEntry(
  id: ProjectId,
  index: number,
  count: number,
  study: ProjectCaseStudyContent = caseStudyFor(id),
): ProjectBookEntry {
  return {
    id,
    number: pad(index + 1),
    total: pad(count),
    title: study.title,
    subtitle: study.subtitle,
    category: study.category,
    overview: study.overview,
    role: study.role,
    challenge: study.challenge,
    contributions: study.contributions,
    technologies: study.technologies,
    images: orderedImages(study.images),
    accent: PROJECT_ACCENTS[id],
    confidentiality: study.confidentiality,
    links: study.links,
  }
}

export function getProjectBookEntries(
  ids: readonly ProjectId[] = PROJECT_BOOK_ORDER,
): readonly ProjectBookEntry[] {
  return ids.map((id, index) => toProjectBookEntry(id, index, ids.length))
}

export const PROJECT_BOOK_ENTRIES: readonly ProjectBookEntry[] =
  getProjectBookEntries()
