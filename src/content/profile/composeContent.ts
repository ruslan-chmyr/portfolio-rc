/**
 * How shared facts and the active profile's overrides combine. One
 * implementation, used by the app (`src/content/index.ts`) and by the
 * build-time semantic fallback (`config/portfolioProfilePlugin.ts`), so the
 * HTML fallback and the interactive page can never disagree.
 *
 * Self-contained (structural types only): it also runs under the node tsconfig.
 */

export class ContentCompositionError extends Error {
  constructor(message: string) {
    super(`[portfolio content] ${message}`)
    this.name = 'ContentCompositionError'
  }
}

type ExperienceFact = { id: string }
type ExperienceOverride = { summary: string; tags: readonly string[] }

/** Shared employment facts + the profile's `summary` and `tags` per entry id. */
export function composeExperienceEntries<F extends ExperienceFact>(
  facts: readonly F[],
  overrides: Readonly<Record<string, ExperienceOverride | undefined>>,
): (F & ExperienceOverride)[] {
  return facts.map((fact) => {
    const override = overrides[fact.id]
    if (!override) throw new ContentCompositionError(`No experience summary for "${fact.id}".`)
    return { ...fact, summary: override.summary, tags: override.tags }
  })
}

type ProjectFacts = {
  title: string
  category: string
  technologies: readonly string[]
  images: Record<string, unknown>
  confidentiality?: string
  links?: readonly { label: string; href: string }[]
}

type ProjectCopy = {
  subtitle: string
  overview: string
  role: string
  challenge?: string
  contributions: readonly string[]
}

/** Selected project ids in book order, validated against the known facts. */
export function selectProjects(
  order: readonly string[],
  facts: Readonly<Record<string, unknown>>,
): string[] {
  return order.map((id) => {
    if (!Object.hasOwn(facts, id)) throw new ContentCompositionError(`Unknown project "${id}".`)
    return id
  })
}

/**
 * Case study for one selected project: shared facts + profile copy. Fields
 * are listed explicitly — no generic deep merge.
 */
export function composeCaseStudy<F extends ProjectFacts, C extends ProjectCopy>(
  id: string,
  facts: F | undefined,
  copy: C | undefined,
) {
  if (!facts) throw new ContentCompositionError(`Unknown project "${id}".`)
  if (!copy) throw new ContentCompositionError(`No project copy for "${id}".`)
  return {
    title: facts.title,
    category: facts.category,
    technologies: facts.technologies,
    images: facts.images as F['images'],
    confidentiality: facts.confidentiality,
    links: facts.links,
    subtitle: copy.subtitle,
    overview: copy.overview,
    role: copy.role,
    challenge: copy.challenge,
    contributions: copy.contributions,
  }
}

type SkillCopyFields = { name: string; shortLabel: string; description: string }

/** `skills.json` item: shared copy, optionally refined per board. */
export type SkillCopyItem = SkillCopyFields & {
  boards?: Partial<Record<string, Partial<SkillCopyFields>>>
}

/**
 * The profile's keyboard boards, in display order: the keys of `skills.json`
 * `categories.boards`, each one a board the code knows.
 */
export function selectSkillBoards<Board extends string>(
  boards: object,
  known: readonly Board[],
): Board[] {
  const keys = Object.keys(boards)
  const unknown = keys.filter((key) => !(known as readonly string[]).includes(key))
  if (keys.length === 0 || unknown.length > 0) {
    throw new ContentCompositionError(
      `skills.json categories.boards must list known boards (${known.join(', ')}); got: ${keys.join(', ') || 'none'}.`,
    )
  }
  return keys as Board[]
}

/**
 * A skill's copy as shown on one board: the shared copy plus that board's
 * overrides (e.g. TypeScript described from the backend side on BE).
 */
export function composeSkillCopy(
  id: string,
  board: string,
  items: Readonly<Record<string, SkillCopyItem | undefined>>,
): SkillCopyFields {
  const item = items[id]
  if (!item) throw new ContentCompositionError(`skills.json has no copy for skill "${id}" on board "${board}".`)
  const { boards, ...shared } = item
  return { ...shared, ...boards?.[board] }
}

/** The About hero lines read together, e.g. "Senior Frontend Engineer" or "Full Stack Engineer". */
export function heroTitle(lines: { lineOne: string; lineTwo: string; lineThree: string }): string {
  return `${lines.lineOne} ${lines.lineTwo} ${lines.lineThree}`
}
