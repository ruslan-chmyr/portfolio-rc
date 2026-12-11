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

/** The About hero words read together, e.g. "Senior Frontend Engineer". */
export function heroTitle(words: { seniority: string; discipline: string; role: string }): string {
  return `${words.seniority} ${words.discipline} ${words.role}`
}
