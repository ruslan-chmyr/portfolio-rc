/**
 * Static SEO output for the active profile, injected into `index.html` at
 * build time so crawlers and link scrapers never depend on JavaScript.
 *
 * Self-contained like `profileConfig.ts` (no app imports) because the Vite
 * plugin runs it under the node tsconfig.
 */
import type { ResolvedPortfolioProfile, SiteConfig } from './profileConfig.ts'

/** Everything the head renderers read. */
export type SeoInput = {
  profile: ResolvedPortfolioProfile
  /** Public social profile URLs (shared contact content). */
  sameAs: readonly string[]
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

/** Canonical homepage URL (with trailing slash), or `null` until a domain is verified. */
export function canonicalUrl(site: SiteConfig): string | null {
  return site.siteUrl ? `${site.siteUrl}/` : null
}

/** Stable entity ids, derived from the canonical URL only (never from the profile). */
export function entityIds(site: SiteConfig) {
  const url = canonicalUrl(site)
  return url
    ? { person: `${url}#person`, website: `${url}#website`, page: `${url}#profilepage` }
    : null
}

/** Person identifier — never changes with the profile. */
export function personId(site: SiteConfig): string | null {
  return entityIds(site)?.person ?? null
}

function absolute(path: string, site: SiteConfig): string | null {
  if (/^https:\/\//.test(path)) return path
  return site.siteUrl ? `${site.siteUrl}${path}` : null
}

export function renderTitle({ profile }: Pick<SeoInput, 'profile'>): string {
  return escapeHtml(profile.manifest.seo.title)
}

/**
 * Schema.org graph. With a verified domain: ProfilePage → mainEntity Person,
 * inside WebSite, all linked by stable `@id`s. Without one, only the Person
 * (ids must be absolute URLs, so they wait for the domain).
 */
export function buildStructuredData({ profile, sameAs }: SeoInput) {
  const { site, manifest } = profile
  const ids = entityIds(site)
  const url = canonicalUrl(site)
  const portrait = site.portrait ? absolute(site.portrait, site) : null
  const person = {
    '@type': 'Person',
    ...(ids ? { '@id': ids.person, url } : {}),
    name: site.name,
    jobTitle: manifest.jobTitle,
    description: manifest.seo.description,
    knowsAbout: manifest.structuredData.knowsAbout,
    ...(portrait ? { image: portrait } : {}),
    ...(sameAs.length > 0 ? { sameAs } : {}),
  }
  if (!ids || !url) return { '@context': 'https://schema.org', ...person }

  const language = site.locale.replace('_', '-')
  return {
    '@context': 'https://schema.org',
    '@graph': [
      person,
      {
        '@type': 'WebSite',
        '@id': ids.website,
        url,
        name: site.name,
        inLanguage: language,
        publisher: { '@id': ids.person },
      },
      {
        '@type': 'ProfilePage',
        '@id': ids.page,
        url,
        name: manifest.seo.title,
        description: manifest.seo.description,
        inLanguage: language,
        isPartOf: { '@id': ids.website },
        mainEntity: { '@id': ids.person },
        about: { '@id': ids.person },
      },
    ],
  }
}

const meta = (attr: 'name' | 'property', key: string, content: string) =>
  `<meta ${attr}="${key}" content="${escapeHtml(content)}" />`

/** `<head>` tags: description, robots, canonical, Open Graph, Twitter and JSON-LD. */
export function renderHeadTags(input: SeoInput): string {
  const { profile } = input
  const { site, manifest } = profile
  const { seo } = manifest
  const og = seo.openGraph
  const canonical = canonicalUrl(site)
  // og:image must be absolute, so it waits for a verified domain.
  const image = profile.ogImage ? absolute(profile.ogImage.publicPath, site) : null
  const imageMeta = og.image
  const jsonLd = JSON.stringify(buildStructuredData(input)).replace(/</g, '\\u003c')

  const tags = [
    meta('name', 'description', seo.description),
    !profile.indexable && meta('name', 'robots', 'noindex, nofollow'),
    canonical && `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    meta('property', 'og:type', og.type),
    meta('property', 'og:locale', site.locale),
    meta('property', 'og:site_name', site.name),
    meta('property', 'og:title', og.title),
    meta('property', 'og:description', og.description),
    canonical && meta('property', 'og:url', canonical),
    image && meta('property', 'og:image', image),
    image && imageMeta && meta('property', 'og:image:alt', imageMeta.alt),
    image && imageMeta?.width && meta('property', 'og:image:width', String(imageMeta.width)),
    image && imageMeta?.height && meta('property', 'og:image:height', String(imageMeta.height)),
    // A large card without an image renders poorly, so fall back to `summary`.
    meta('name', 'twitter:card', image ? seo.twitter.card : 'summary'),
    meta('name', 'twitter:title', og.title),
    meta('name', 'twitter:description', og.description),
    image && meta('name', 'twitter:image', image),
    image && imageMeta && meta('name', 'twitter:image:alt', imageMeta.alt),
    `<script type="application/ld+json">${jsonLd}</script>`,
  ]
  return tags.filter(Boolean).join('\n    ')
}

/**
 * Crawl access is always allowed, so crawlers can read each page's `noindex`
 * (blocking crawling would hide it). The `Sitemap:` line appears only when
 * the sitemap itself is published.
 */
export function renderRobotsTxt(profile: Pick<ResolvedPortfolioProfile, 'site' | 'indexable'>): string {
  const sitemap = renderSitemapXml(profile) ? `\nSitemap: ${profile.site.siteUrl}/sitemap.xml\n` : ''
  return `User-agent: *\nAllow: /\n${sitemap}`
}

/** Single canonical homepage; only for indexable builds with a verified domain. */
export function renderSitemapXml(profile: Pick<ResolvedPortfolioProfile, 'site' | 'indexable'>): string | null {
  const url = canonicalUrl(profile.site)
  if (!url || !profile.indexable) return null
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${escapeHtml(url)}</loc></url>
</urlset>
`
}
