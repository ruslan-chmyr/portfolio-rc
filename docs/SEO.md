# SEO

All SEO output is static HTML, generated at build time by
`config/portfolioProfilePlugin.ts` from `src/content/profile/seo.ts`.
Crawlers and link-preview scrapers never need to run JavaScript.

The site is a single page. The homepage is the only canonical URL, and there
are no separate URLs per profile.

## What is generated

| Output | Source | Changes with profile |
| --- | --- | --- |
| `<title>` | `profile.json` `seo.title` | yes |
| `meta description` | `seo.description` | yes |
| `og:title`, `og:description`, `og:type`, `og:site_name` | `seo.openGraph`, `en/site.json` `name` | title and description |
| `og:image` (+ alt, width, height) | `seo.openGraph.image`, published at `/og-image.<ext>` | yes |
| `twitter:card`, `twitter:title`, `twitter:description`, `twitter:image` | `seo.twitter`, `seo.openGraph` | yes |
| `link rel=canonical`, `og:url` | `en/site.json` `siteUrl` | **no** |
| JSON-LD `Person` | Shared: `@id`, `name`, `url`, `sameAs` (contact socials). Profile: `jobTitle`, `description`, `knowsAbout` | professional attributes only |
| Prerendered `<main data-prerender>` in `#root` | Name, `jobTitle`, About intro, resume link | yes |
| `meta robots noindex` | Non-production modes and draft profiles | — |
| `robots.txt` | `en/site.json` only | **no** |
| `sitemap.xml` | `en/site.json` `siteUrl` (homepage only) | **no** |

The prerendered block is visually hidden. React replaces it on its first
render, so the visible page doesn't change. It contains the same text as the
About section, and a test checks that it stays consistent.

The visible `<h1>` is the About greeting ("Hi, I'm Ruslan"). It is profile
copy (`about.json`). The professional title appears in the About hero words,
the prerendered `<h1>`, `<title>` and JSON-LD `jobTitle`, which are all
checked against `profile.json` `jobTitle`.

The Person `@id` is `<siteUrl>/#person`. It depends only on the canonical URL,
so search engines see the same person whichever profile is published.

## Current state

- `en/site.json` has `"siteUrl": null` because the production domain hasn't
  been confirmed yet. Until it is set:
  - No canonical link, `og:url` or Person `@id`/`url`.
  - No `og:image`, because it must be an absolute URL.
  - No `sitemap.xml`; `robots.txt` has no `Sitemap:` line.
- No Open Graph image exists yet (`seo.openGraph.image: null`), so the card is
  `twitter:card=summary`.

To enable all of these, set `siteUrl` to the verified https origin, for
example `"https://example.com"`.

## Indexing rules

- `npm run build` (production mode) with a `published` profile: indexable.
- Anything else (`npm run dev`, `npm run build:preview`, draft profiles):
  every page has `<meta name="robots" content="noindex, nofollow">`.
  `robots.txt` stays `Allow: /` on purpose, so crawlers can read the noindex
  tag; blocking them would hide it.
- Draft profiles can't be built in production mode at all.

## SEO migration checklist (switching the published profile)

1. The new profile resolves with `npm run build` and passes `npm test`.
2. `profile.json` `jobTitle` matches the About hero words. `seo.title` and
   `seo.openGraph.title` read `<name> — <jobTitle>`.
3. A new Open Graph image is in `assets/`, about 1200×630, with alt text,
   width and height. Consider a new file name so social caches refresh.
4. The resume PDF is in `assets/`. It is still published at `/resume.pdf`, so
   existing links keep working.
5. `siteUrl` is unchanged. The canonical URL and Person `@id` must not change.
6. Deploy. Then check the live page source for the new `<title>`,
   description, `og:*`, `twitter:*`, the JSON-LD `jobTitle` and the absence of
   `noindex`.
7. Validate with the Rich Results Test (JSON-LD) and a social preview debugger
   (for example LinkedIn Post Inspector or the Facebook Sharing Debugger).
   These also refresh the cached previews.
8. Ask Google to recrawl (below).

## Google Search Console recrawl

1. Open Search Console for the property that covers the production domain.
   A Domain property, verified by DNS, is preferred.
2. **URL Inspection** → enter the homepage URL → **Test live URL**. Check that
   the rendered HTML shows the new title and description, and that indexing
   is allowed.
3. Click **Request indexing**.
4. **Sitemaps** → submit or resubmit `https://<domain>/sitemap.xml`. This is
   only available once `siteUrl` is set.
5. A few days later, check **URL Inspection** again to confirm the new title
   and description are indexed. Search snippets can lag behind indexing.
