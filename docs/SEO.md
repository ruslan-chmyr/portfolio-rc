# SEO

All SEO output is static HTML, generated at build time by
`config/portfolioProfilePlugin.ts`:

- head tags and JSON-LD from `src/content/profile/seo.ts`;
- the semantic fallback from `src/content/profile/semanticFallback.ts`.

Crawlers, link-preview scrapers and visitors without JavaScript never depend
on the client bundle.

The site is a single page. The homepage is the only canonical URL, and there
are no separate URLs per profile.

## Indexing

A page is indexable only when **all** of these hold:

1. The active profile is `published`.
2. The Vite mode is `production`.
3. The deployment is `production`: `PORTFOLIO_DEPLOYMENT=production`, or,
   when that is unset, `VERCEL_ENV=production`.
4. `PORTFOLIO_SITE_URL` is set to the verified production origin (see
   [ENVIRONMENT.md](ENVIRONMENT.md)).

Anything else (dev server, `npm run build:preview`, Vercel preview or
development deployments, a local `npm run build` with no deployment set, a
draft profile, a missing domain) gets
`<meta name="robots" content="noindex, nofollow">` in the HTML itself. The
build logs why. A production deployment that ends up noindex, for example
without `PORTFOLIO_SITE_URL`, logs a warning.

`robots.txt` always allows crawling, so crawlers can read the noindex tag;
blocking them would hide it. `sitemap.xml`, and the `Sitemap:` line in
`robots.txt`, are published only for indexable builds.

## What is generated

| Output | Source | Changes with profile |
| --- | --- | --- |
| `<title>` | `profile.json` `seo.title` | yes |
| `meta description` | `seo.description` | yes |
| `meta robots` | Indexing rules above | — |
| `link rel=canonical`, `og:url` | `PORTFOLIO_SITE_URL` | **no** |
| `og:type`, `og:title`, `og:description` | `seo.openGraph` | title and description |
| `og:locale`, `og:site_name` | `site.json` `locale`, `name` | no |
| `og:image` (+ alt, width, height), `twitter:image` | `seo.openGraph.image`, published at `/og/<profile>-<contenthash>.<ext>` | yes |
| `twitter:card`, `twitter:title`, `twitter:description` | `seo.twitter`, `seo.openGraph` | yes |
| JSON-LD `@graph` | See below | professional attributes only |
| Semantic fallback in `#root` | Shared + active-profile content | yes |
| `robots.txt` | Indexing rules | no |
| `sitemap.xml` | `PORTFOLIO_SITE_URL`, indexable builds only | no |

### Structured data

With a verified domain, the page carries one schema.org graph with stable
identifiers derived from the canonical URL. They never change with the
profile:

- **`Person`** — `<PORTFOLIO_SITE_URL>/#person`.
  - Shared: `name`, `url`, `sameAs` (the contact social links), and `image`
    from `site.json` `portrait` when set.
  - Profile: `jobTitle`, `description`, `knowsAbout`.
- **`WebSite`** — `<PORTFOLIO_SITE_URL>/#website`: `url`, `name`, `inLanguage`;
  `publisher` points to the Person.
- **`ProfilePage`** — `<PORTFOLIO_SITE_URL>/#profilepage`: `url`, `name`,
  `description`, `inLanguage`; `isPartOf` points to the WebSite;
  `mainEntity` and `about` point to the Person.

Without a domain, only a plain `Person` is emitted, without `@id`, `url` or
`image`, because those need absolute URLs.

### Semantic fallback

`#root` contains a real, readable document built from the same content and
the same composition functions (`composeContent.ts`) as the app:

- the name and job title (`<h1>`), and the resume link if configured;
- About and expertise;
- Skills, grouped by the profile's keyboard boards (Frontend Engineering,
  Backend Engineering when the profile has it, AI & Automation), with the
  same per-board copy as the keyboard (`composeSkillCopy`);
- Engineering Stories;
- Experience, with `<time>` periods;
- the selected project case studies in book order;
- Contact: email and social links.

All labels come from content.

- **Without JavaScript:** the fallback is visible and scrollable, with
  minimal inline styles. It is the page.
- **With JavaScript:** an inline `<head>` script adds `html.has-js` before
  first paint, so the fallback never flashes. React replaces it on mount, and
  the interactive page is unchanged.

There is no hidden keyword block. The fallback shows the same content the
interactive page shows.

## Current state

- `PORTFOLIO_SITE_URL` is not set in the repository; it is deployment
  configuration. **Production deployments are noindex until it is set.**
  Without it there is no canonical URL, `og:url`, `og:image`, JSON-LD `@id`s
  or sitemap. Set it on the hosting provider to the verified https origin,
  for example `https://example.com`. It is the single source of the domain;
  `site.json` no longer has a `siteUrl` field (the build rejects one).
- `site.json` `portrait` is `null`. The portrait is bundled with a hashed
  file name, so there's no stable public URL for it. Publish one, for example
  under `public/`, and set its path to add `Person.image`.
- No Open Graph image exists yet (`seo.openGraph.image: null`), so the card is
  `twitter:card=summary`.
- No resume URL is configured, so the Resume link is hidden.

## SEO migration checklist (switching the published profile)

1. The new profile resolves with `npm run build` and passes
   `VITE_PORTFOLIO_PROFILE=<id> npm test`.
2. `jobTitle` matches the hero lines (the build enforces this). `seo.title`
   and `seo.openGraph.title` read `<name> — <jobTitle>`.
3. An Open Graph image is in `assets/`, about 1200×630, with alt text, width
   and height. Its URL is content-hashed per profile, so caches refresh
   automatically.
4. Set `VITE_<PROFILE>_RESUME_URL` in the production environment.
5. `PORTFOLIO_SITE_URL` is unchanged. The canonical URL and `@id`s must not change.
6. Deploy. Then check the live page source for:
   - the new `<title>`, description, `og:*` and `twitter:*`;
   - the JSON-LD `jobTitle`;
   - the fallback content;
   - **no** `noindex`.
7. Validate with the Rich Results Test or the Schema Markup Validator
   (JSON-LD), and a social preview debugger (for example LinkedIn Post
   Inspector or the Facebook Sharing Debugger).
8. Ask Google to recrawl (below).

## Google Search Console recrawl

1. Open Search Console for the property that covers the production domain.
   A Domain property, verified by DNS, is preferred.
2. **URL Inspection** → enter the homepage URL → **Test live URL**. Check that
   the rendered HTML shows the new title and description, and that indexing
   is allowed.
3. Click **Request indexing**.
4. **Sitemaps** → submit or resubmit `https://<domain>/sitemap.xml`. It is
   published only by indexable builds.
5. A few days later, check **URL Inspection** again to confirm the new title
   and description are indexed. Search snippets can lag behind indexing.
