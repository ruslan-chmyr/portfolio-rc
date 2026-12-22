# Environment configuration

Every setting the portfolio reads from the environment. Content (identity,
social links, project copy, UI text) stays in `src/content/` JSON and is never
configured here. The template is [`.env.example`](../.env.example).

## Inventory

| Variable | Kind | Needed | Default when unset | Read by |
| --- | --- | --- | --- | --- |
| `VITE_PORTFOLIO_PROFILE` | Public, build-time | Optional | `frontend` | Vite plugin (profile resolver) |
| `VITE_FRONTEND_RESUME_URL` | Public, build-time, profile-specific | Optional | No Resume link | Profile resolver → `__PORTFOLIO_PROFILE__` |
| `VITE_FULLSTACK_RESUME_URL` | Public, build-time, profile-specific | Optional | No Resume link | Profile resolver → `__PORTFOLIO_PROFILE__` |
| `PORTFOLIO_SITE_URL` | Build-time (not bundled) | **Required for indexing** | No canonical URL, noindex | Profile resolver → SEO output |
| `PORTFOLIO_DEPLOYMENT` | Build-time (not bundled) | Optional (non-Vercel hosts) | `VERCEL_ENV`, else `unknown` | Profile resolver |
| `VERCEL_ENV` | Build-time, **supplied by Vercel** | — | `unknown` | Profile resolver (fallback) |
| `RESEND_API_KEY` | **Server-only secret** | **Required for the contact form** | API answers 503 | `api/contact.ts` |
| `CONTACT_FROM_EMAIL` | Server-only | **Required for the contact form** | API answers 503 | `api/contact.ts` |
| `CONTACT_TO_EMAIL` | Server-only | **Required for the contact form** | API answers 503 | `api/contact.ts` |
| `CONTACT_RATE_LIMIT_WINDOW_MS` | Server-only | Optional | `60000` (1000–3600000) | `api/contact.ts` |
| `CONTACT_RATE_LIMIT_MAX` | Server-only | Optional | `5` (1–100) | `api/contact.ts` |
| `CONTACT_RESEND_TIMEOUT_MS` | Server-only | Optional | `10000` (1000–60000) | `api/contact.ts` |
| `VITE_CONTACT_API_URL` | Public, build-time | Optional (dev) | `/api/contact` | `submitContactMessage.ts` |
| `VITE_CONTACT_ALLOW_MOCK` | Public, build-time | Optional (dev) | off | `submitContactMessage.ts` (dev server only) |
| `VITE_ANALYTICS_ENABLED` | Public, build-time | Optional | off | Analytics resolver → `__PORTFOLIO_ANALYTICS__` |
| `VITE_UMAMI_WEBSITE_ID` | Public, build-time | Needed for analytics | analytics off | Analytics resolver |
| `VITE_UMAMI_SCRIPT_URL` | Public, build-time | Needed for analytics | analytics off | Analytics resolver |
| `VITE_ANALYTICS_ALLOW_NON_PRODUCTION` | Public, build-time | Optional | off (production only) | Analytics resolver |
| `VITE_ANALYTICS_CONSENT_MODE` | Public, build-time | Optional | `opt-out` | Analytics resolver |
| `VITE_SPEED_INSIGHTS_ENABLED` | Public, build-time | Optional | on for Vercel production | Analytics resolver |

Notes:

- **One resolution path.** The Vite plugin (`config/portfolioProfilePlugin.ts`)
  loads the build environment once and passes it to `resolvePortfolioProfile`
  (`src/content/profile/profileConfig.ts`). The app receives only
  `{ id, indexable, resumeUrl }` through `__PORTFOLIO_PROFILE__`; it never
  reads `import.meta.env` for profile, resume or domain values.
- **Server-only values** are read from `process.env` inside the serverless
  function at request time. They never use a `VITE_` prefix, are not part of
  the runtime profile and are not in `dist/` (a test checks client code never
  references them). The API never logs them.
- **Validation.** `PORTFOLIO_SITE_URL` must be a bare `https` origin (no path,
  query, fragment or credentials), parsed with the URL API. Resume URLs must
  be `https`; Google Drive *download* links are rejected so the resume always
  opens in Drive's viewer. Invalid values stop the build with a clear message.
  Invalid optional contact numbers fall back to their defaults.
- **Analytics** follows the same path: `resolveAnalyticsConfig`
  (`src/shared/analytics/analyticsConfig.ts`) runs in the same plugin and the
  app reads only `__PORTFOLIO_ANALYTICS__` (see [analytics.md](analytics.md)).
- **Not used:** `VERCEL_URL` (a per-deployment `*.vercel.app` host) is never
  used as the canonical URL.

## When a change needs a redeployment

| Change | Redeploy? |
| --- | --- |
| Any `VITE_*` or `PORTFOLIO_*` variable | **Yes**: they are applied at build time. |
| `RESEND_API_KEY`, `CONTACT_*` | **Yes** on Vercel: environment changes apply to new deployments. |
| New resume PDF uploaded through Google Drive → *Manage versions* → *Upload new version* | **No**: the share URL stays the same. |
| A different resume file (new share URL) | Yes: update `VITE_<PROFILE>_RESUME_URL` and redeploy. |
| Content JSON in `src/content/` | Yes (commit and deploy). |

## Resume links

The active profile's URL (`VITE_FRONTEND_RESUME_URL` or
`VITE_FULLSTACK_RESUME_URL`) is used everywhere a Resume link appears:

- the navigation's Resume link, wherever the navigation shows it: the top
  bar (About, Contact, other sections), the mobile menu and the side rail;
- the semantic HTML fallback header.

Each is a plain link with `target="_blank"`, `rel="noopener noreferrer"`, no
`download` attribute, and the accessible name "Resume (opens in a new tab)".
With no URL configured, no Resume link is rendered anywhere.

For Google Drive: upload the PDF, *Share* → *General access* → *Anyone with
the link* (Viewer), *Copy link*, and use that
`https://drive.google.com/file/d/<id>/view?usp=sharing` URL.

## Local setup

```sh
cp .env.example .env        # git-ignored; edit as needed
npm install
npm run dev                 # Frontend profile
VITE_PORTFOLIO_PROFILE=fullstack npm run dev   # Full Stack draft
```

- Leave `PORTFOLIO_SITE_URL` empty locally; local builds are noindex anyway.
- The contact form posts to `/api/contact`, which `vite` does not serve. Use
  `VITE_CONTACT_ALLOW_MOCK=true` for a fake success in `npm run dev`, or run
  `vercel dev` with the server-only variables to send real email.
- A shell variable overrides `.env`, for example
  `VITE_PORTFOLIO_PROFILE=frontend npm run build`.

## Vercel setup

Project → Settings → Environment Variables:

| Variable | Production | Preview | Development |
| --- | --- | --- | --- |
| `PORTFOLIO_SITE_URL` | your domain, e.g. `https://example.com` | optional, same value | — |
| `VITE_PORTFOLIO_PROFILE` | `frontend` (or unset) | optional, e.g. `fullstack` for draft previews | optional |
| `VITE_FRONTEND_RESUME_URL` | Drive share URL | same | optional |
| `VITE_FULLSTACK_RESUME_URL` | — (draft) | optional | optional |
| `RESEND_API_KEY` | secret (mark *Sensitive*) | optional | — |
| `CONTACT_FROM_EMAIL` | verified sender | optional | — |
| `CONTACT_TO_EMAIL` | your inbox | optional | — |
| `CONTACT_RATE_LIMIT_*`, `CONTACT_RESEND_TIMEOUT_MS` | optional | optional | — |
| `VITE_ANALYTICS_ENABLED` | `true` | — (leave unset) | — |
| `VITE_UMAMI_WEBSITE_ID`, `VITE_UMAMI_SCRIPT_URL` | from Umami | — | — |

Analytics setup, consent and verification: [analytics.md](analytics.md).

- Do **not** set `PORTFOLIO_DEPLOYMENT` on Vercel: `VERCEL_ENV` already
  says `production` or `preview`.
- Build command `npm run build`, output directory `dist`. `api/contact.ts`
  is deployed as a serverless function automatically.
- Add the domain under Settings → Domains, then set `PORTFOLIO_SITE_URL` to
  it and redeploy. Production pages become indexable only then.
- Enable Vercel Firewall rate limiting on `POST /api/contact`.
- After deploying, check the page source: canonical and `og:url` use your
  domain, there is no `noindex`, and `/sitemap.xml` exists. Preview
  deployments must show `noindex`.

## Safety

- `.env` and `.env.*` are git-ignored; only `.env.example` is tracked.
- A clean checkout (no `.env`) builds the Frontend profile.
- The Full Stack draft can't be built for production
  (`PORTFOLIO_DEPLOYMENT=production`, `VERCEL_ENV=production` or a plain
  `npm run build`) and is always noindex.
