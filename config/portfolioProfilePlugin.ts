import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { extname, resolve } from 'node:path'
import { loadEnv, type Plugin } from 'vite'
import {
  composeCaseStudy,
  composeExperienceEntries,
  composeSkillCopy,
  selectProjects,
  selectSkillBoards,
  type SkillCopyItem,
} from '../src/content/profile/composeContent.ts'
import { KNOWN_SKILL_BOARD_CATEGORIES, SKILL_CATALOG } from '../src/features/skills/model/skillCatalog.ts'
import {
  profileDir,
  resolvePortfolioProfile,
  toRuntimeProfile,
  type ProfileContentSource,
  type ResolvedPortfolioProfile,
} from '../src/content/profile/profileConfig.ts'
import {
  resolveAnalyticsConfig,
  toRuntimeAnalytics,
  type ResolvedAnalyticsConfig,
} from '../src/shared/analytics/analyticsConfig.ts'
import {
  renderHeadTags,
  renderRobotsTxt,
  renderSitemapXml,
  renderTitle,
} from '../src/content/profile/seo.ts'
import {
  HAS_JS_SCRIPT,
  renderSemanticFallback,
  SEMANTIC_FALLBACK_STYLE,
  type FallbackContent,
} from '../src/content/profile/semanticFallback.ts'

/** Read-only file access rooted at `src/content/`. */
export function createFileContentSource(contentRoot: string): ProfileContentSource {
  const file = (path: string) => resolve(contentRoot, path)
  return {
    exists: (path) => existsSync(file(path)),
    readJson: (path) =>
      existsSync(file(path)) ? JSON.parse(readFileSync(file(path), 'utf8')) : undefined,
    hash: (path) => createHash('sha256').update(readFileSync(file(path))).digest('hex').slice(0, 10),
  }
}

type ProjectFacts = Parameters<typeof composeCaseStudy>[1] & {}
type ProjectCopy = Parameters<typeof composeCaseStudy>[2] & {}
type ProfileProjects = { order: string[]; studies: Record<string, ProjectCopy> }
type SharedExperience = {
  heading: FallbackContent['experience']['heading']
  entries: Omit<FallbackContent['experience']['entries'][number], 'summary' | 'tags'>[]
}
type ExperienceOverrides = { entries: Record<string, { summary: string; tags: string[] }> }
type SkillsJson = {
  categories: { boards: Record<string, { title: string }> }
  items: Record<string, SkillCopyItem | undefined>
}
type ContactJson = Omit<FallbackContent['contact'], 'externalLabel'> & { links: { externalLabel: string } }

/**
 * The fallback's content, composed from the same JSON files and with the same
 * composition functions as `src/content/index.ts`. Shapes were validated by
 * the resolver.
 */
export function readFallbackContent(
  profile: ResolvedPortfolioProfile,
  source: ProfileContentSource,
): FallbackContent {
  const dir = profileDir(profile.id)
  const read = <T>(path: string) => source.readJson(path) as T
  const projects = read<ProfileProjects>(`${dir}/projects.json`)
  const facts = Object.fromEntries(
    projects.order.map((id) => [id, read<ProjectFacts | undefined>(`en/projects/${id}.json`)]),
  )
  const sharedExperience = read<SharedExperience>('en/experience.json')
  const contact = read<ContactJson>('en/contact.json')
  const skills = read<SkillsJson>(`${dir}/skills.json`)
  return {
    name: profile.site.name,
    jobTitle: profile.manifest.jobTitle,
    resumeUrl: profile.resumeUrl,
    about: read(`${dir}/about.json`),
    navigation: read('en/navigation.json'),
    experience: {
      heading: sharedExperience.heading,
      entries: composeExperienceEntries(
        sharedExperience.entries,
        read<ExperienceOverrides>(`${dir}/experience.json`).entries,
      ),
    },
    // Same boards, keys and copy rules as the keyboard (`skillsConfig.ts`).
    skills: {
      boards: selectSkillBoards(skills.categories.boards, KNOWN_SKILL_BOARD_CATEGORIES).map((board) => ({
        id: board,
        title: skills.categories.boards[board]!.title,
        skills: SKILL_CATALOG[board].map((key) => composeSkillCopy(key.id, board, skills.items)),
      })),
    },
    stories: read(`${dir}/stories.json`),
    projects: {
      fields: read<{ fields: FallbackContent['projects']['fields'] }>('en/projects/index.json').fields,
      studies: selectProjects(projects.order, facts).map((id) => ({
        id,
        ...composeCaseStudy(id, facts[id], projects.studies[id]),
      })),
    },
    contact: { ...contact, externalLabel: contact.links.externalLabel },
    footer: read('en/footer.json'),
  }
}

const MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
}

/**
 * Resolves the active professional profile once and shares it with:
 * - the app: `@profile` alias (only the active profile is bundled) and the
 *   `__PORTFOLIO_PROFILE__` constant (id, indexability, resume URL) and the
 *   `__PORTFOLIO_ANALYTICS__` constant (Umami / Speed Insights, see docs/analytics.md);
 * - `index.html`: title, head metadata, JSON-LD and the semantic fallback;
 * - the build output: the active profile's Open Graph image (content-hashed),
 *   robots.txt and, for indexable builds, sitemap.xml.
 *
 * Profile assets live outside `public/`, so inactive profiles' files are
 * never copied into `dist/`.
 */
export function portfolioProfile(options: { root?: string } = {}): Plugin {
  const root = options.root ?? process.cwd()
  const contentRoot = resolve(root, 'src/content')
  const source = createFileContentSource(contentRoot)
  let profile: ResolvedPortfolioProfile
  let analytics: ResolvedAnalyticsConfig
  let command: 'build' | 'serve' = 'serve'

  return {
    name: 'portfolio-profile',
    config(_config, env) {
      command = env.command
      // All prefixes: VITE_* plus PORTFOLIO_SITE_URL / PORTFOLIO_DEPLOYMENT / VERCEL_ENV.
      // The resolvers read only those keys; only toRuntimeProfile() / toRuntimeAnalytics()
      // reach the bundle, so server-only variables (RESEND_*, CONTACT_*) are never exposed.
      const buildEnv = loadEnv(env.mode, root, '')
      profile = resolvePortfolioProfile({ env: buildEnv, mode: env.mode, source })
      analytics = resolveAnalyticsConfig({
        env: buildEnv,
        deployment: profile.deployment,
        siteUrl: profile.site.siteUrl,
        mode: env.mode,
      })
      return {
        resolve: {
          alias: { '@profile': resolve(contentRoot, profileDir(profile.id)) },
        },
        define: {
          __PORTFOLIO_PROFILE__: JSON.stringify(toRuntimeProfile(profile)),
          __PORTFOLIO_ANALYTICS__: JSON.stringify(toRuntimeAnalytics(analytics)),
        },
      }
    },
    configResolved(config) {
      if (command !== 'build') return
      const state = profile.indexable ? 'indexable' : `noindex (${profile.noindexReasons.join('; ')})`
      config.logger.info(`[portfolio profile] ${profile.id} · ${profile.deployment} deployment · ${state}`)
      if (profile.deployment === 'production' && !profile.indexable) {
        config.logger.warn(
          `[portfolio profile] Production deployment is NOT indexable: ${profile.noindexReasons.join('; ')}.`,
        )
      }
      const umami = analytics.umami.enabled
        ? `Umami on${analytics.umami.domains.length ? ` (${analytics.umami.domains.join(', ')})` : ''}`
        : `Umami off (${analytics.disabledReasons.join('; ')})`
      const speed = `Speed Insights ${analytics.speedInsights.enabled ? 'on' : 'off'}`
      config.logger.info(`[analytics] ${umami} · ${speed} · consent ${analytics.consentMode}`)
    },
    transformIndexHtml(html) {
      const sameAs = Object.values(
        (source.readJson('en/contact.json') as { socials: Record<string, { href: string }> }).socials,
      ).map((s) => s.href)
      const input = { profile, sameAs }
      return html
        .replace('%CONTENT_TITLE%', renderTitle(input))
        .replace(
          '<!-- %CONTENT_META% -->',
          `${HAS_JS_SCRIPT}\n    ${renderHeadTags(input)}\n    ${SEMANTIC_FALLBACK_STYLE}`,
        )
        .replace('<!-- %CONTENT_PRERENDER% -->', renderSemanticFallback(readFallbackContent(profile, source)))
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const og = profile.ogImage
        if (!og || req.url?.split('?')[0] !== og.publicPath) return next()
        const file = resolve(contentRoot, og.source)
        res.setHeader('Content-Type', MIME[extname(file).toLowerCase()] ?? 'application/octet-stream')
        res.end(readFileSync(file))
      })
    },
    generateBundle() {
      if (profile.ogImage) {
        this.emitFile({
          type: 'asset',
          fileName: profile.ogImage.publicPath.slice(1),
          source: readFileSync(resolve(contentRoot, profile.ogImage.source)),
        })
      }
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: renderRobotsTxt(profile) })
      const sitemap = renderSitemapXml(profile)
      if (sitemap) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap })
    },
  }
}
