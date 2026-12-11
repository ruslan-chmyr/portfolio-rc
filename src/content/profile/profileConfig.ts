/**
 * Professional profile contract and the single profile resolver.
 *
 * Self-contained on purpose (no app or Node imports): it is executed by the
 * Vite plugin (`config/portfolioProfilePlugin.ts`, under the node tsconfig)
 * and type-checked with the app. The app never re-resolves the profile; it
 * reads the plugin's result through `activeProfile.ts`.
 */

export const PORTFOLIO_PROFILE_IDS = ['frontend', 'fullstack'] as const
export type PortfolioProfileId = (typeof PORTFOLIO_PROFILE_IDS)[number]

export const DEFAULT_PORTFOLIO_PROFILE: PortfolioProfileId = 'frontend'
export const PORTFOLIO_PROFILE_ENV = 'VITE_PORTFOLIO_PROFILE'

/** `draft` profiles never reach a production build. */
export type PortfolioProfileStatus = 'published' | 'draft'

/** Stable public paths for profile assets (same URL whichever profile is active). */
export const RESUME_PUBLIC_PATH = '/resume.pdf'
export const OG_IMAGE_PUBLIC_BASENAME = '/og-image'
const OG_IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp'] as const

/** Content files every profile must provide, relative to its directory. */
export const REQUIRED_PROFILE_FILES = [
  'about.json',
  'intro.json',
  'skills.json',
  'stories.json',
  'experience.json',
  'projects.json',
] as const

/** Shared identity (`src/content/en/site.json`), identical for every profile. */
export type SiteConfig = {
  name: string
  /** Verified production origin, e.g. `https://example.com`. `null` until confirmed. */
  siteUrl: string | null
}

export type ProfileOgImage = {
  /** File inside the profile's `assets/` directory, e.g. `og-image.png`. */
  file: string
  alt: string
  width?: number
  height?: number
}

export type ProfileSeo = {
  /** Document `<title>`. */
  title: string
  description: string
  openGraph: {
    title: string
    description: string
    /** Open Graph object type, e.g. `website`. */
    type: string
    image: ProfileOgImage | null
  }
  twitter: {
    /** `summary` or `summary_large_image`; `summary` is used while no image is set. */
    card: string
  }
}

/** `src/content/profiles/<id>/profile.json` for a complete profile. */
export type ProfileManifest = {
  id: PortfolioProfileId
  status: PortfolioProfileStatus
  /** Professional title; must match the About hero words. */
  jobTitle: string
  /** PDF inside the profile's `assets/` directory, or `null` for "coming soon". */
  resume: string | null
  seo: ProfileSeo
  structuredData: { knowsAbout: readonly string[] }
}

/** What the app receives at build time (`__PORTFOLIO_PROFILE__`). */
export type RuntimeProfile = {
  id: PortfolioProfileId
  /** False for dev, preview-mode and draft builds: pages carry `noindex`. */
  indexable: boolean
  /** Public resume URL, or `''` when the profile has no resume yet. */
  resumeUrl: string
}

export type ResolvedPortfolioProfile = RuntimeProfile & {
  manifest: ProfileManifest
  site: SiteConfig
  /** Source paths (relative to `src/content/`) of assets to publish. */
  assets: { resume: string | null; ogImage: string | null }
  /** Public URL path of the Open Graph image, or `null`. */
  ogImagePath: string | null
}

/** Read-only view of `src/content/`, injected so tests can use fixtures. */
export type ProfileContentSource = {
  /** Parsed JSON at a path relative to `src/content/`, or `undefined` if absent. */
  readJson(path: string): unknown
  exists(path: string): boolean
}

export class ProfileConfigError extends Error {
  constructor(message: string) {
    super(`[portfolio profile] ${message}`)
    this.name = 'ProfileConfigError'
  }
}

export const profileDir = (id: PortfolioProfileId) => `profiles/${id}`

/** Validates the env value; empty or unset means the default profile. */
export function parseProfileId(raw: string | undefined): PortfolioProfileId {
  const value = raw?.trim() ?? ''
  if (value === '') return DEFAULT_PORTFOLIO_PROFILE
  if ((PORTFOLIO_PROFILE_IDS as readonly string[]).includes(value)) {
    return value as PortfolioProfileId
  }
  throw new ProfileConfigError(
    `${PORTFOLIO_PROFILE_ENV}="${value}" is not a known profile. Use one of: ${PORTFOLIO_PROFILE_IDS.join(', ')}.`,
  )
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

function assertManifest(id: PortfolioProfileId, raw: unknown): ProfileManifest {
  const where = `${profileDir(id)}/profile.json`
  if (!isRecord(raw)) throw new ProfileConfigError(`${where} is missing.`)
  if (raw.id !== id) {
    throw new ProfileConfigError(`${where} declares id "${String(raw.id)}", expected "${id}".`)
  }
  if (raw.status !== 'published' && raw.status !== 'draft') {
    throw new ProfileConfigError(`${where} needs "status": "published" | "draft".`)
  }
  return raw as ProfileManifest
}

function missingManifestFields(m: ProfileManifest): string[] {
  const record = (v: unknown): Record<string, unknown> => (isRecord(v) ? v : {})
  const seo = record(m.seo)
  const og = record(seo.openGraph)
  const tw = record(seo.twitter)
  const sd = record(m.structuredData)
  const checks: [string, boolean][] = [
    ['jobTitle', isText(m.jobTitle)],
    ['resume', m.resume === null || isText(m.resume)],
    ['seo.title', isText(seo.title)],
    ['seo.description', isText(seo.description)],
    ['seo.openGraph.title', isText(og.title)],
    ['seo.openGraph.description', isText(og.description)],
    ['seo.openGraph.type', isText(og.type)],
    ['seo.openGraph.image', og.image === null || (isRecord(og.image) && isText(og.image.file) && isText(og.image.alt))],
    ['seo.twitter.card', isText(tw.card)],
    ['structuredData.knowsAbout', Array.isArray(sd.knowsAbout) && sd.knowsAbout.length > 0],
  ]
  return checks.filter(([, ok]) => !ok).map(([field]) => field)
}

function assertSite(raw: unknown): SiteConfig {
  if (!isRecord(raw) || !isText(raw.name)) {
    throw new ProfileConfigError('en/site.json needs a "name".')
  }
  const { siteUrl } = raw
  if (siteUrl === null || siteUrl === undefined) return { name: raw.name, siteUrl: null }
  if (typeof siteUrl !== 'string' || !/^https:\/\/[^/\s]+\/?$/.test(siteUrl)) {
    throw new ProfileConfigError(
      `en/site.json "siteUrl" must be an https origin such as "https://example.com", got "${String(siteUrl)}".`,
    )
  }
  return { name: raw.name, siteUrl: siteUrl.replace(/\/$/, '') }
}

/** Cross-references between profile overrides and shared facts. */
function contentProblems(id: PortfolioProfileId, source: ProfileContentSource): string[] {
  const dir = profileDir(id)
  const problems: string[] = []

  const sharedExperience = source.readJson('en/experience.json')
  const sharedIds = isRecord(sharedExperience) && Array.isArray(sharedExperience.entries)
    ? sharedExperience.entries.map((e) => (isRecord(e) ? String(e.id) : ''))
    : []
  const experience = source.readJson(`${dir}/experience.json`)
  const overrides = isRecord(experience) && isRecord(experience.entries) ? experience.entries : {}
  for (const entryId of sharedIds) {
    const o = overrides[entryId]
    if (!isRecord(o) || !isText(o.summary)) {
      problems.push(`experience.json has no summary for entry "${entryId}"`)
    }
  }
  for (const extra of Object.keys(overrides)) {
    if (!sharedIds.includes(extra)) problems.push(`experience.json overrides unknown entry "${extra}"`)
  }

  const projects = source.readJson(`${dir}/projects.json`)
  const order: unknown[] = isRecord(projects) && Array.isArray(projects.order) ? projects.order : []
  const studies = isRecord(projects) && isRecord(projects.studies) ? projects.studies : {}
  if (!isRecord(projects) || !isText(projects.coverYears)) problems.push('projects.json needs "coverYears"')
  if (order.length === 0) problems.push('projects.json "order" selects no projects')
  if (new Set(order).size !== order.length) problems.push('projects.json "order" repeats a project')
  for (const projectId of order) {
    if (!source.exists(`en/projects/${String(projectId)}.json`)) {
      problems.push(`projects.json selects "${String(projectId)}", which has no shared facts in en/projects/`)
    }
    const study = studies[String(projectId)]
    if (!isRecord(study) || !isText(study.subtitle) || !isText(study.overview) || !isText(study.role)
      || !Array.isArray(study.contributions)) {
      problems.push(`projects.json has incomplete copy for "${String(projectId)}"`)
    }
  }
  return problems
}

function ogImagePublicPath(file: string): string {
  const ext = OG_IMAGE_EXTENSIONS.find((e) => file.toLowerCase().endsWith(e))
  if (!ext) {
    throw new ProfileConfigError(`Open Graph image "${file}" must be one of ${OG_IMAGE_EXTENSIONS.join(', ')}.`)
  }
  return `${OG_IMAGE_PUBLIC_BASENAME}${ext}`
}

/**
 * Resolve and validate the active profile. Throws `ProfileConfigError` for an
 * unknown id, a draft profile in a production build, or incomplete content.
 *
 * @param mode Vite mode. Only `production` builds may be indexed, and only
 *   `published` profiles may be built in `production` mode.
 */
export function resolvePortfolioProfile(options: {
  requested: string | undefined
  mode: string
  source: ProfileContentSource
}): ResolvedPortfolioProfile {
  const { mode, source } = options
  const id = parseProfileId(options.requested)
  const dir = profileDir(id)
  const manifest = assertManifest(id, source.readJson(`${dir}/profile.json`))

  if (manifest.status !== 'published' && mode === 'production') {
    throw new ProfileConfigError(
      `Profile "${id}" is ${manifest.status} and cannot be built for production. ` +
        'Preview it with `vite` or `vite build --mode preview` (pages are noindex), or publish it first.',
    )
  }

  const missingFiles = REQUIRED_PROFILE_FILES.filter((f) => !source.exists(`${dir}/${f}`))
  const missingFields = missingManifestFields(manifest)
  if (missingFiles.length > 0 || missingFields.length > 0) {
    const parts = [
      missingFiles.length > 0 && `missing files: ${missingFiles.join(', ')}`,
      missingFields.length > 0 && `profile.json missing: ${missingFields.join(', ')}`,
    ].filter(Boolean)
    throw new ProfileConfigError(`Profile "${id}" is incomplete (${dir}/) — ${parts.join('; ')}.`)
  }

  const problems = contentProblems(id, source)
  if (problems.length > 0) {
    throw new ProfileConfigError(`Profile "${id}" content is inconsistent: ${problems.join('; ')}.`)
  }

  const resume = manifest.resume ? `${dir}/assets/${manifest.resume}` : null
  if (manifest.resume && !manifest.resume.toLowerCase().endsWith('.pdf')) {
    throw new ProfileConfigError(`Resume "${manifest.resume}" must be a PDF.`)
  }
  const ogFile = manifest.seo.openGraph.image?.file ?? null
  const ogImage = ogFile ? `${dir}/assets/${ogFile}` : null
  for (const asset of [resume, ogImage]) {
    if (asset && !source.exists(asset)) throw new ProfileConfigError(`Asset ${asset} does not exist.`)
  }

  return {
    id,
    indexable: manifest.status === 'published' && mode === 'production',
    resumeUrl: resume ? RESUME_PUBLIC_PATH : '',
    manifest,
    site: assertSite(source.readJson('en/site.json')),
    assets: { resume, ogImage },
    ogImagePath: ogFile ? ogImagePublicPath(ogFile) : null,
  }
}

/** The subset the browser bundle needs. */
export function toRuntimeProfile(profile: ResolvedPortfolioProfile): RuntimeProfile {
  return { id: profile.id, indexable: profile.indexable, resumeUrl: profile.resumeUrl }
}
