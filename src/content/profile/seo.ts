/**
 * Static SEO output for the active profile, injected into `index.html` at
 * build time so crawlers and link scrapers never depend on JavaScript.
 *
 * Self-contained like `profileConfig.ts` (no app imports) because the Vite
 * plugin runs it under the node tsconfig.
 */
import type { ResolvedPortfolioProfile, SiteConfig } from './profileConfig.ts'

/** Everything the renderers read; built from the resolved profile and its content. */
export type SeoInput = {
  profile: ResolvedPortfolioProfile
  /** Public social profile URLs (shared contact content). */
  sameAs: readonly string[]
  /** Visible About copy, mirrored in the prerendered fallback. */
  about: { lead: string; detail: string }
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

/** Person identifier — derived from the canonical URL only, so it never changes with the profile. */
export function personId(site: SiteConfig): string | null {
  const url = canonicalUrl(site)
  return url ? `${url}#person` : null
}

function absolute(path: string, site: SiteConfig): string | null {
  return site.siteUrl ? `${site.siteUrl}${path}` : null
}

export function renderTitle({ profile }: Pick<SeoInput, 'profile'>): string {
  return escapeHtml(profile.manifest.seo.title)
}

export function buildPersonJsonLd({ profile, sameAs }: Pick<SeoInput, 'profile' | 'sameAs'>) {
  const { site, manifest } = profile
  const id = personId(site)
  const url = canonicalUrl(site)
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    ...(id ? { '@id': id } : {}),
    name: site.name,
    ...(url ? { url } : {}),
    jobTitle: manifest.jobTitle,
    description: manifest.seo.description,
    knowsAbout: manifest.structuredData.knowsAbout,
    ...(sameAs.length > 0 ? { sameAs } : {}),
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
  const image = profile.ogImagePath ? absolute(profile.ogImagePath, site) : null
  const imageMeta = og.image

  const jsonLd = JSON.stringify(buildPersonJsonLd(input)).replace(/</g, '\\u003c')

  const tags = [
    meta('name', 'description', seo.description),
    !profile.indexable && meta('name', 'robots', 'noindex, nofollow'),
    canonical && `<link rel="canonical" href="${escapeHtml(canonical)}" />`,
    meta('property', 'og:type', og.type),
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
 * Semantic fallback rendered inside `#root`. Visually hidden, and replaced
 * by React on its first render, so the visual experience is unchanged.
 */
export function renderPrerender({ profile, about }: SeoInput): string {
  const { site, manifest } = profile
  const resume = profile.resumeUrl
    ? `\n        <p><a href="${escapeHtml(profile.resumeUrl)}">Resume (PDF)</a></p>`
    : ''
  return `<main data-prerender style="position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0">
        <h1>${escapeHtml(site.name)} — ${escapeHtml(manifest.jobTitle)}</h1>
        <p>${escapeHtml(about.lead)}</p>
        <p>${escapeHtml(about.detail)}</p>${resume}
      </main>`
}

/** Independent of the active profile: depends only on the shared site config. */
export function renderRobotsTxt(site: SiteConfig): string {
  const sitemap = site.siteUrl ? `\nSitemap: ${site.siteUrl}/sitemap.xml\n` : ''
  return `User-agent: *\nAllow: /\n${sitemap}`
}

/** Single canonical homepage; `null` until a verified domain is configured. */
export function renderSitemapXml(site: SiteConfig): string | null {
  const url = canonicalUrl(site)
  if (!url) return null
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${escapeHtml(url)}</loc></url>
</urlset>
`
}
