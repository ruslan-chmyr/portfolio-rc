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

/** External resume URL per profile (e.g. a Google Drive share link). */
export const RESUME_URL_ENV: Record<PortfolioProfileId, string> = {
  frontend: 'VITE_FRONTEND_RESUME_URL',
  fullstack: 'VITE_FULLSTACK_RESUME_URL',
}

/**
 * Canonical production origin, e.g. `https://example.com`. The only source of
 * the domain: canonical, `og:url`, JSON-LD ids, robots.txt and sitemap.xml all
 * derive from it. Unset = no canonical URL and noindex. Never derived from
 * Vercel's per-deployment `VERCEL_URL`.
 */
export const SITE_URL_ENV = 'PORTFOLIO_SITE_URL'

/** Explicit deployment environment; falls back to `VERCEL_ENV`. */
export const DEPLOYMENT_ENV = 'PORTFOLIO_DEPLOYMENT'
export const DEPLOYMENTS = ['production', 'preview', 'development'] as const
/** `unknown`: nothing says this build is a production deployment (e.g. a local build). */
export type Deployment = (typeof DEPLOYMENTS)[number] | 'unknown'

/** `draft` profiles never reach a production deployment. */
export type PortfolioProfileStatus = 'published' | 'draft'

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

/** Shared identity content (`src/content/en/site.json`), identical for every profile. */
export type SiteContentJson = {
  name: string
  /** Open Graph locale, e.g. `en_US`. */
  locale: string
  /** Public portrait path (under `public/`) or absolute URL, for JSON-LD. `null` if none is published. */
  portrait: string | null
}

/** Resolved site identity: shared content + the configured production origin. */
export type SiteConfig = SiteContentJson & {
  /** `PORTFOLIO_SITE_URL` as a bare origin, e.g. `https://example.com`; `null` when unset. */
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
  /** Professional title; must equal the About hero words read together. */
  jobTitle: string
  seo: ProfileSeo
  structuredData: { knowsAbout: readonly string[] }
}

/** What the app receives at build time (`__PORTFOLIO_PROFILE__`). */
export type RuntimeProfile = {
  id: PortfolioProfileId
  /** True only for a published profile in a production deployment with a verified domain. */
  indexable: boolean
  /** External resume URL, or `''` when the profile has none configured. */
  resumeUrl: string
}

export type ResolvedPortfolioProfile = RuntimeProfile & {
  manifest: ProfileManifest
  site: SiteConfig
  deployment: Deployment
  /** Why the build is not indexable (empty when it is). */
  noindexReasons: readonly string[]
  /** Open Graph image source (relative to `src/content/`) and its public path. */
  ogImage: { source: string; publicPath: string } | null
}

/** Read-only view of `src/content/`, injected so tests can use fixtures. */
export type ProfileContentSource = {
  /** Parsed JSON at a path relative to `src/content/`, or `undefined` if absent. */
  readJson(path: string): unknown
  exists(path: string): boolean
  /** Short content hash of a file, for cache-busting public asset names. */
  hash(path: string): string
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

/**
 * Deployment environment: `PORTFOLIO_DEPLOYMENT` when set, else Vercel's
 * `VERCEL_ENV`, else `unknown`. Only `production` may be indexed.
 */
export function resolveDeployment(env: Readonly<Record<string, string | undefined>>): Deployment {
  const explicit = env[DEPLOYMENT_ENV]?.trim()
  if (explicit) {
    if ((DEPLOYMENTS as readonly string[]).includes(explicit)) return explicit as Deployment
    throw new ProfileConfigError(
      `${DEPLOYMENT_ENV}="${explicit}" is invalid. Use one of: ${DEPLOYMENTS.join(', ')}.`,
    )
  }
  const vercel = env.VERCEL_ENV?.trim()
  if (vercel && (DEPLOYMENTS as readonly string[]).includes(vercel)) return vercel as Deployment
  return 'unknown'
}

/**
 * Parse an absolute HTTPS URL with the URL API. Rejects other schemes and
 * embedded credentials. Returns the normalized href.
 */
export function parseHttpsUrl(raw: string, what: string): URL {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    throw new ProfileConfigError(`${what} "${raw}" is not a valid absolute URL.`)
  }
  if (url.protocol !== 'https:') throw new ProfileConfigError(`${what} "${raw}" must use https.`)
  if (url.username || url.password) throw new ProfileConfigError(`${what} "${raw}" must not contain credentials.`)
  return url
}

/** Bare https origin: no path, query or fragment. Returns it without a trailing slash. */
export function parseSiteOrigin(raw: string): string {
  const url = parseHttpsUrl(raw, SITE_URL_ENV)
  // `new URL` keeps "?" / "#" with empty values out of search/hash; reject them in the input too.
  if (url.pathname !== '/' || url.search || url.hash || /[?#]/.test(raw)) {
    throw new ProfileConfigError(`${SITE_URL_ENV} must be an origin such as "https://example.com", got "${raw}".`)
  }
  return url.origin
}

/** The canonical production origin from `PORTFOLIO_SITE_URL`, or `null` when unset. */
export function resolveSiteUrl(env: Readonly<Record<string, string | undefined>>): string | null {
  const raw = env[SITE_URL_ENV]?.trim()
  return raw ? parseSiteOrigin(raw) : null
}

/**
 * Google Drive links that download the file instead of opening Drive's viewer
 * (`uc?export=download`, `drive.usercontent.google.com/download`).
 */
function isForcedDriveDownload(url: URL): boolean {
  const host = url.hostname
  if (host === 'drive.usercontent.google.com') return true
  return (
    (host === 'drive.google.com' || host === 'docs.google.com') &&
    url.searchParams.get('export') === 'download'
  )
}

/**
 * The profile's resume URL from its env variable, or `''` when unset. Any
 * HTTPS URL works; for Google Drive use the "anyone with the link" share URL
 * (`https://drive.google.com/file/d/<id>/view?usp=sharing`), which opens the
 * PDF viewer. Replacing the file via Drive "Manage versions" keeps that URL.
 */
export function resolveResumeUrl(
  id: PortfolioProfileId,
  env: Readonly<Record<string, string | undefined>>,
): string {
  const raw = env[RESUME_URL_ENV[id]]?.trim()
  if (!raw) return ''
  const url = parseHttpsUrl(raw, RESUME_URL_ENV[id])
  if (isForcedDriveDownload(url)) {
    throw new ProfileConfigError(
      `${RESUME_URL_ENV[id]} is a Google Drive download link; use the file's share link ` +
        '(https://drive.google.com/file/d/<id>/view?usp=sharing) so the resume opens in the viewer.',
    )
  }
  return url.href
}

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== ''

/** Value at a dotted path, e.g. `seo.openGraph.title`. */
function at(root: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((node, key) => (isRecord(node) ? node[key] : undefined), root)
}

type FieldRule = 'text' | 'list' | 'record' | 'optionalImage'

const ok: Record<FieldRule, (v: unknown) => boolean> = {
  text: isText,
  list: (v) => Array.isArray(v) && v.length > 0 && v.every(isText),
  record: (v) => isRecord(v) && Object.keys(v).length > 0,
  optionalImage: (v) => v === null || (isRecord(v) && isText(v.file) && isText(v.alt)),
}

/** Required nested fields per profile file. Ids inside records are checked by the app tests. */
const REQUIRED_FIELDS: Record<string, Record<string, FieldRule>> = {
  'profile.json': {
    jobTitle: 'text',
    'seo.title': 'text',
    'seo.description': 'text',
    'seo.openGraph.title': 'text',
    'seo.openGraph.description': 'text',
    'seo.openGraph.type': 'text',
    'seo.openGraph.image': 'optionalImage',
    'seo.twitter.card': 'text',
    'structuredData.knowsAbout': 'list',
  },
  'about.json': {
    'heroLines.lineOne': 'text',
    'heroLines.lineTwo': 'text',
    'heroLines.lineThree': 'text',
    'greeting.text': 'text',
    'intro.lead': 'text',
    'intro.detail': 'text',
    'expertise.primary': 'text',
    'expertise.secondary': 'text',
    'portrait.alt': 'text',
    scrollLabel: 'text',
  },
  'intro.json': { 'caption.segments': 'list', 'scrollHint.words': 'list' },
  'skills.json': { items: 'record', groups: 'record', 'categories.boards': 'record' },
  'stories.json': {
    items: 'record',
    categoryLabels: 'record',
    'panel.ariaLabel': 'text',
    'detail.sections.challenge': 'text',
    'detail.sections.approach': 'text',
    'detail.sections.outcome': 'text',
  },
  'experience.json': { entries: 'record' },
  'projects.json': { order: 'list', studies: 'record' },
}

function fieldProblems(id: PortfolioProfileId, source: ProfileContentSource): string[] {
  const problems: string[] = []
  for (const [file, rules] of Object.entries(REQUIRED_FIELDS)) {
    const json = source.readJson(`${profileDir(id)}/${file}`)
    for (const [path, rule] of Object.entries(rules)) {
      if (!ok[rule](at(json, path))) problems.push(`${file} ${path}`)
    }
  }
  return problems
}

/** Cross-references between profile overrides, shared facts and the manifest. */
function crossReferenceProblems(id: PortfolioProfileId, source: ProfileContentSource): string[] {
  const dir = profileDir(id)
  const problems: string[] = []
  const read = (file: string) => source.readJson(`${dir}/${file}`)

  const sharedEntries = at(source.readJson('en/experience.json'), 'entries')
  const sharedIds = Array.isArray(sharedEntries) ? sharedEntries.map((e) => String(at(e, 'id'))) : []
  const overrides = at(read('experience.json'), 'entries')
  const overrideRecord = isRecord(overrides) ? overrides : {}
  for (const entryId of sharedIds) {
    const o = overrideRecord[entryId]
    if (!isText(at(o, 'summary')) || !Array.isArray(at(o, 'tags'))) {
      problems.push(`experience.json has no summary/tags for entry "${entryId}"`)
    }
  }
  for (const extra of Object.keys(overrideRecord)) {
    if (!sharedIds.includes(extra)) problems.push(`experience.json overrides unknown entry "${extra}"`)
  }

  const projects = read('projects.json')
  const order = at(projects, 'order')
  const orderList: unknown[] = Array.isArray(order) ? order : []
  if (new Set(orderList).size !== orderList.length) problems.push('projects.json "order" repeats a project')
  for (const projectId of orderList.map(String)) {
    if (!source.exists(`en/projects/${projectId}.json`)) {
      problems.push(`projects.json selects "${projectId}", which has no shared facts in en/projects/`)
    }
    const study = at(projects, `studies.${projectId}`)
    if (!isText(at(study, 'subtitle')) || !isText(at(study, 'overview')) || !isText(at(study, 'role'))
      || !ok.list(at(study, 'contributions'))) {
      problems.push(`projects.json has incomplete copy for "${projectId}"`)
    }
  }

  const stories = at(read('stories.json'), 'items')
  for (const [storyId, story] of Object.entries(isRecord(stories) ? stories : {})) {
    for (const field of ['title', 'subtitle', 'challenge', 'approach', 'outcome']) {
      if (!isText(at(story, field))) problems.push(`stories.json "${storyId}" is missing ${field}`)
    }
  }

  const boards = at(read('skills.json'), 'categories.boards')
  for (const [board, copy] of Object.entries(isRecord(boards) ? boards : {})) {
    for (const field of ['label', 'ariaLabel', 'title']) {
      if (!isText(at(copy, field))) problems.push(`skills.json board "${board}" is missing ${field}`)
    }
  }

  const skills = at(read('skills.json'), 'items')
  for (const [skillId, skill] of Object.entries(isRecord(skills) ? skills : {})) {
    if (!isText(at(skill, 'name')) || !isText(at(skill, 'shortLabel'))) {
      problems.push(`skills.json "${skillId}" is missing name/shortLabel`)
    }
  }

  const about = read('about.json')
  const hero = ['lineOne', 'lineTwo', 'lineThree'].map((k) => at(about, `heroLines.${k}`)).join(' ')
  const jobTitle = at(read('profile.json'), 'jobTitle')
  if (isText(jobTitle) && hero !== jobTitle) {
    problems.push(`about.json hero lines "${hero}" do not match profile.json jobTitle "${jobTitle}"`)
  }
  return problems
}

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

function assertSite(raw: unknown, siteUrl: string | null): SiteConfig {
  if (!isRecord(raw) || !isText(raw.name) || !isText(raw.locale)) {
    throw new ProfileConfigError('en/site.json needs "name" and "locale".')
  }
  // One source of truth for the domain.
  if ('siteUrl' in raw) {
    throw new ProfileConfigError(`en/site.json "siteUrl" is no longer read; set ${SITE_URL_ENV} instead.`)
  }
  const portrait = raw.portrait == null ? null : String(raw.portrait)
  if (portrait && !portrait.startsWith('/')) parseHttpsUrl(portrait, 'en/site.json "portrait"')
  return { name: raw.name, siteUrl, locale: raw.locale, portrait }
}

function ogImagePublicPath(id: PortfolioProfileId, file: string, hash: string): string {
  const ext = OG_IMAGE_EXTENSIONS.find((e) => file.toLowerCase().endsWith(e))
  if (!ext) {
    throw new ProfileConfigError(`Open Graph image "${file}" must be one of ${OG_IMAGE_EXTENSIONS.join(', ')}.`)
  }
  // Profile-specific and content-hashed: a new image gets a new URL, so
  // social caches never keep showing another profile's preview.
  return `/og/${id}-${hash}${ext}`
}

/**
 * Resolve and validate the active profile. Throws `ProfileConfigError` for an
 * unknown id, a draft profile in a production build, incomplete content or
 * invalid URLs.
 *
 * Indexing needs all of: a `published` profile, Vite `production` mode, a
 * `production` deployment (`PORTFOLIO_DEPLOYMENT` or `VERCEL_ENV`) and a
 * `PORTFOLIO_SITE_URL`. Everything else is `noindex`.
 *
 * @param mode Vite mode.
 * @param env Build environment (Vite `loadEnv` with all prefixes).
 */
export function resolvePortfolioProfile(options: {
  env: Readonly<Record<string, string | undefined>>
  mode: string
  source: ProfileContentSource
}): ResolvedPortfolioProfile {
  const { env, mode, source } = options
  const id = parseProfileId(env[PORTFOLIO_PROFILE_ENV])
  const dir = profileDir(id)
  const deployment = resolveDeployment(env)
  const manifest = assertManifest(id, source.readJson(`${dir}/profile.json`))

  // Drafts may be previewed (dev server, `--mode preview`, preview/development
  // deployments) but never built for an unknown or production deployment.
  const draftAllowed =
    deployment === 'preview' || deployment === 'development' ||
    (mode !== 'production' && deployment !== 'production')
  if (manifest.status !== 'published' && !draftAllowed) {
    throw new ProfileConfigError(
      `Profile "${id}" is ${manifest.status} and cannot be built for production. ` +
        'Preview it with `vite`, `vite build --mode preview` or a preview deployment (pages are noindex), or publish it first.',
    )
  }

  const missingFiles = REQUIRED_PROFILE_FILES.filter((f) => !source.exists(`${dir}/${f}`))
  if (missingFiles.length > 0) {
    throw new ProfileConfigError(`Profile "${id}" is incomplete (${dir}/) — missing files: ${missingFiles.join(', ')}.`)
  }
  const missingFields = fieldProblems(id, source)
  if (missingFields.length > 0) {
    throw new ProfileConfigError(`Profile "${id}" is incomplete — missing or empty: ${missingFields.join(', ')}.`)
  }
  const problems = crossReferenceProblems(id, source)
  if (problems.length > 0) {
    throw new ProfileConfigError(`Profile "${id}" content is inconsistent: ${problems.join('; ')}.`)
  }

  const site = assertSite(source.readJson('en/site.json'), resolveSiteUrl(env))
  const resumeUrl = resolveResumeUrl(id, env)

  const ogFile = manifest.seo.openGraph.image?.file ?? null
  const ogSource = ogFile ? `${dir}/assets/${ogFile}` : null
  if (ogSource && !source.exists(ogSource)) throw new ProfileConfigError(`Asset ${ogSource} does not exist.`)
  const ogImage = ogSource && ogFile
    ? { source: ogSource, publicPath: ogImagePublicPath(id, ogFile, source.hash(ogSource)) }
    : null

  const noindexReasons = [
    manifest.status !== 'published' && `profile "${id}" is ${manifest.status}`,
    mode !== 'production' && `Vite mode is "${mode}"`,
    deployment !== 'production' && `deployment is "${deployment}" (set ${DEPLOYMENT_ENV}=production or deploy via VERCEL_ENV=production)`,
    !site.siteUrl && `${SITE_URL_ENV} is not set`,
  ].filter((r): r is string => typeof r === 'string')

  return {
    id,
    indexable: noindexReasons.length === 0,
    resumeUrl,
    manifest,
    site,
    deployment,
    noindexReasons,
    ogImage,
  }
}

/** The subset the browser bundle needs. */
export function toRuntimeProfile(profile: ResolvedPortfolioProfile): RuntimeProfile {
  return { id: profile.id, indexable: profile.indexable, resumeUrl: profile.resumeUrl }
}
