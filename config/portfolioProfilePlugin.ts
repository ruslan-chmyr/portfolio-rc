import { existsSync, readFileSync } from 'node:fs'
import { extname, resolve } from 'node:path'
import { loadEnv, type Plugin } from 'vite'
import {
  PORTFOLIO_PROFILE_ENV,
  RESUME_PUBLIC_PATH,
  profileDir,
  resolvePortfolioProfile,
  toRuntimeProfile,
  type ProfileContentSource,
  type ResolvedPortfolioProfile,
} from '../src/content/profile/profileConfig.ts'
import {
  renderHeadTags,
  renderPrerender,
  renderRobotsTxt,
  renderSitemapXml,
  renderTitle,
  type SeoInput,
} from '../src/content/profile/seo.ts'

/** Read-only file access rooted at `src/content/`. */
export function createFileContentSource(contentRoot: string): ProfileContentSource {
  return {
    exists: (path) => existsSync(resolve(contentRoot, path)),
    readJson: (path) => {
      const file = resolve(contentRoot, path)
      return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : undefined
    },
  }
}

type AboutCopy = { intro: { lead: string; detail: string } }
type ContactCopy = { socials: Record<string, { href: string }> }

function seoInput(profile: ResolvedPortfolioProfile, source: ProfileContentSource): SeoInput {
  const about = source.readJson(`${profileDir(profile.id)}/about.json`) as AboutCopy
  const contact = source.readJson('en/contact.json') as ContactCopy
  return {
    profile,
    sameAs: Object.values(contact.socials).map((s) => s.href),
    about: about.intro,
  }
}

const MIME: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
}

/**
 * Resolves the active professional profile once and shares it with:
 * - the app: `@profile` alias (only the active profile is bundled) and the
 *   `__PORTFOLIO_PROFILE__` constant;
 * - `index.html`: title, head metadata, JSON-LD and prerendered content;
 * - the build output: the active profile's resume / Open Graph image at
 *   stable public paths, plus profile-independent robots.txt and sitemap.xml.
 *
 * Profile assets live outside `public/`, so inactive profiles' files are
 * never copied into `dist/`.
 */
export function portfolioProfile(options: { root?: string } = {}): Plugin {
  const root = options.root ?? process.cwd()
  const contentRoot = resolve(root, 'src/content')
  const source = createFileContentSource(contentRoot)
  let profile: ResolvedPortfolioProfile

  /** Public path → source file, for the active profile only. */
  const publicAssets = () => {
    const map = new Map<string, string>()
    if (profile.assets.resume) map.set(RESUME_PUBLIC_PATH, resolve(contentRoot, profile.assets.resume))
    if (profile.assets.ogImage && profile.ogImagePath) {
      map.set(profile.ogImagePath, resolve(contentRoot, profile.assets.ogImage))
    }
    return map
  }

  return {
    name: 'portfolio-profile',
    config(_config, { mode }) {
      const env = loadEnv(mode, root, 'VITE_')
      profile = resolvePortfolioProfile({
        requested: env[PORTFOLIO_PROFILE_ENV],
        mode,
        source,
      })
      return {
        resolve: {
          alias: { '@profile': resolve(contentRoot, profileDir(profile.id)) },
        },
        define: {
          __PORTFOLIO_PROFILE__: JSON.stringify(toRuntimeProfile(profile)),
        },
      }
    },
    transformIndexHtml(html) {
      const input = seoInput(profile, source)
      return html
        .replace('%CONTENT_TITLE%', renderTitle(input))
        .replace('<!-- %CONTENT_META% -->', renderHeadTags(input))
        .replace('<!-- %CONTENT_PRERENDER% -->', renderPrerender(input))
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = req.url ? publicAssets().get(req.url.split('?')[0]) : undefined
        if (!file) return next()
        res.setHeader('Content-Type', MIME[extname(file).toLowerCase()] ?? 'application/octet-stream')
        res.end(readFileSync(file))
      })
    },
    generateBundle() {
      for (const [publicPath, file] of publicAssets()) {
        this.emitFile({ type: 'asset', fileName: publicPath.slice(1), source: readFileSync(file) })
      }
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: renderRobotsTxt(profile.site) })
      const sitemap = renderSitemapXml(profile.site)
      if (sitemap) this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap })
    },
  }
}
