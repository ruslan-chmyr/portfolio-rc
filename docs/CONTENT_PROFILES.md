# Content profiles

The portfolio can present the same person under different professional
profiles. Each build serves exactly one profile, chosen at build time. There is
no profile switch in the UI, and every profile uses the same URL.

| Profile | Status | Notes |
| --- | --- | --- |
| `frontend` | published | Default. Senior Frontend Engineer, the current site. |
| `fullstack` | draft | Complete draft: Full Stack Engineer (no seniority level) with an FE / BE / AI keyboard. Builds for development and preview only (noindex). |

## Directory structure

```
src/content/
├── en/                         # Shared facts, identical for every profile
│   ├── site.json               # Name, og locale, public portrait (domain: PORTFOLIO_SITE_URL)
│   ├── common.json             # Common UI labels
│   ├── navigation.json
│   ├── contact.json            # Email, social links, form copy
│   ├── footer.json
│   ├── experience.json         # Employers, roles, periods, years, ids
│   └── projects/
│       ├── index.json          # Book UI labels, profile-neutral cover copy, field labels
│       └── <project-id>.json   # Confirmed facts: title, category, technologies,
│                               # images and alt text, confidentiality, links
├── profiles/
│   ├── frontend/               # Published profile
│   │   ├── profile.json        # Manifest: status, jobTitle, seo, structuredData
│   │   ├── about.json          # Hero lines, greeting, intro, expertise
│   │   ├── intro.json          # Intro caption
│   │   ├── skills.json         # Boards (FE / AI), group labels, keyboard skill copy
│   │   ├── stories.json        # Engineering Stories copy
│   │   ├── experience.json     # Summary and tags per experience entry id
│   │   ├── projects.json       # order (selection) and per-project copy
│   │   └── assets/             # Optional: Open Graph image
│   └── fullstack/              # Draft profile: same files, FE / BE / AI boards,
│                               # six stories; README lists draft content
├── profile/
│   ├── profileConfig.ts        # Ids, contracts, validation, the single resolver
│   ├── composeContent.ts       # How shared facts and profile overrides combine
│   ├── seo.ts                  # Head tags, JSON-LD, robots.txt, sitemap.xml
│   ├── semanticFallback.ts     # Build-time HTML fallback inside #root
│   └── activeProfile.ts        # The resolved profile as the app sees it
├── index.ts                    # Combines shared facts with the active profile
└── types.ts                    # Content contracts
```

Profile content only changes how things are presented. It never repeats
facts. Overrides are explicit and limited to these fields, combined by
`composeContent.ts`:

- **Experience:** the profile supplies `summary` and `tags` for each shared
  entry id. Employer names, roles, periods and years stay shared.
- **Projects:** the profile chooses which projects appear and in what order
  (`order`), and the presentation copy for each project (`subtitle`, `overview`, `role`, `challenge`, `contributions`).
  Titles, categories, technologies, images and confidentiality notices stay
  shared.

`src/content/index.ts` keeps its original exports (`aboutContent`,
`experienceContent`, `projectCaseStudies` and the rest), so components don't
know that profiles exist.

The About hero is three neutral lines, `heroLines.lineOne`, `lineTwo` and
`lineThree`, for example Senior / Frontend / Engineer or
Full / Stack / Engineer. They fill the same three animated slots. Read
together they must equal `profile.json` `jobTitle`; the build checks this.

## Running each profile

| Goal | Command |
| --- | --- |
| Frontend, local dev | `npm run dev` (or `VITE_PORTFOLIO_PROFILE=frontend npm run dev` when `.env` selects another profile) |
| Full Stack, local dev | `VITE_PORTFOLIO_PROFILE=fullstack npm run dev` |
| Frontend, production build | `npm run build` (indexable only on a production deployment with `PORTFOLIO_SITE_URL`) |
| Full Stack, preview build (noindex) | `VITE_PORTFOLIO_PROFILE=fullstack npm run build:preview`, then `npm run preview` |
| Full Stack, Vercel preview | Set `VITE_PORTFOLIO_PROFILE=fullstack` for the Preview environment |
| Tests against the Full Stack profile | `VITE_PORTFOLIO_PROFILE=fullstack npm test` |
| Type-check every profile's JSON | `npm run typecheck:profiles` |

A shell variable wins over `.env`, so `VITE_PORTFOLIO_PROFILE=frontend npm
run build` builds the Frontend profile even if `.env` selects `fullstack`.

`VITE_PORTFOLIO_PROFILE=fullstack npm run build` fails on purpose: the
profile is a draft. `VITE_FULLSTACK_RESUME_URL` may stay empty for previews
(no Resume link is rendered).

## The Full Stack draft

Same contracts and files as the Frontend profile; only presentation differs.

- **Title:** "Full Stack Engineer", level-neutral, used for the hero
  (Full / Stack / Engineer), `jobTitle`, the HTML and Open Graph titles
  ("Ruslan Chmyr — Full Stack Engineer"), JSON-LD `jobTitle` and the fallback
  `<h1>`.
- **About:** draft intro, detail and expertise lines. They keep "7+ years of
  commercial frontend experience" and do not claim Full Stack years.
- **Skills:** three boards, FE / BE / AI. FE and AI are identical to the
  Frontend profile. BE holds 19 draft topics in four groups (Runtime &
  Frameworks, Database & Storage, API & Security, Infrastructure &
  Engineering). `typescript`, `rest-apis` and `cicd` reuse their FE ids and
  carry BE-specific descriptions through `items.<id>.boards.be`. Long BE
  names use short keycap legends (PG, Valid, Test, BE System); the
  inspection panel shows the full name.
- **Stories:** the four commercial stories, unchanged, plus two draft BE
  stories (API & Application Architecture, Data Modeling & Persistence),
  ordered FE, BE, AI.
- **Experience / Projects:** same employers, dates, titles, selection,
  order, images and NDA notices. Only small wording changes (for example
  "API-driven Back Office interfaces", "API Integration" tag); no backend
  responsibilities are added.
- **SEO:** "Ruslan Chmyr — Full Stack Engineer"; same canonical URL and
  Person `@id` as the Frontend profile; always noindex while draft.

Draft content that needs confirmation before publishing is listed in
`profiles/fullstack/README.md`.

## Configuration

| Variable | Purpose |
| --- | --- |
| `VITE_PORTFOLIO_PROFILE` | `frontend` \| `fullstack`. Unset = `frontend`. |
| `VITE_FRONTEND_RESUME_URL` | HTTPS resume URL for the frontend profile. Unset = no Resume link. |
| `VITE_FULLSTACK_RESUME_URL` | HTTPS resume URL for the fullstack profile. |
| `PORTFOLIO_SITE_URL` | Canonical production origin (bare https). Unset = no canonical URL, noindex. Shared by every profile. |
| `PORTFOLIO_DEPLOYMENT` | `production` \| `preview` \| `development`. Unset = `VERCEL_ENV`, else `unknown`. |

The complete inventory, including the server-only contact variables, is in
[ENVIRONMENT.md](ENVIRONMENT.md).

Set them in the shell, in `.env` / `.env.local`, or in the hosting
provider's build settings. See `.env.example`, the only tracked env file:
`.env` and `.env.*` are git-ignored, so a local profile choice (for example
`VITE_PORTFOLIO_PROFILE=fullstack`) never reaches other checkouts. A clean
checkout builds the Frontend profile.

### Single resolution

`config/portfolioProfilePlugin.ts` resolves the profile once, in Vite's
`config` hook. It loads the whole build environment with Vite's `loadEnv` and
calls `resolvePortfolioProfile` from `profileConfig.ts`. The same result then
feeds all of the following:

- **Content bundling:** the `@profile` alias points at
  `src/content/profiles/<id>/`, so only the active profile's JSON is bundled.
- **The app:** `__PORTFOLIO_PROFILE__` (`{ id, indexable, resumeUrl }`), read
  through `activeProfile.ts`. Only the active profile's resume URL is passed
  in. Never read `import.meta.env` for profile values: Vite would bundle every
  `VITE_*` variable you reference.
- **`index.html`:** the title, head metadata, JSON-LD and the semantic
  fallback (see `docs/SEO.md`).
- **The build output:** the Open Graph image, `robots.txt` and `sitemap.xml`.
- **Vitest:** `vitest.config.ts` uses the same plugin.

`tsc -b` checks `@profile/*` against `profiles/frontend/` (`tsconfig.app.json`
`paths`). `npm run typecheck:profiles` (`scripts/typecheck-profiles.mjs`)
type-checks the app once per profile directory with a generated tsconfig that
extends `tsconfig.app.json` and only re-points `@profile/*`; new profiles are
picked up automatically. A new profile must use the same file shapes. Profile-specific
records (`skills.json` boards, groups and items, `stories.json` items and
category labels) are partial in the types; `realProfiles.test.ts` checks that
each profile covers what its boards and stories use.

### Shared catalogs vs profile content

- **Shared catalogs (code, every build):** `skillCatalog.ts` (board kinds;
  per board the key ids, colors, widths, groups and icon keys) and
  `storyCatalog.ts` (story ids, order, board, cover, related skills). They
  hold no copy, and a Frontend build includes the BE key and story
  definitions unused. This is accepted; there is no build flag to strip them.
- **Profile content (only the active profile is bundled):** which boards and
  stories a profile shows, every visible string (skill names, legends,
  descriptions, group and board labels, story text), `profile.json`
  metadata and positioning copy. A Frontend build contains no Full Stack copy,
  metadata or positioning.

Skill copy is composed in one place, `composeSkillCopy` in
`composeContent.ts`: an item's shared copy plus `items.<id>.boards.<board>`.
The keyboard (`skillsConfig.ts`) and the build-time semantic fallback both use
it with the same catalog. `getSkill(id, board)` returns only that board's
definition (`undefined` if the board is inactive or lacks the skill);
`getSkill(id)` returns the first active board's definition.

## Validation and publication

The resolver throws a `ProfileConfigError` with a clear message, and the build
stops, when:

- `VITE_PORTFOLIO_PROFILE` or `PORTFOLIO_DEPLOYMENT` has an unknown value.
- `profile.json` is missing, or its `id` doesn't match its directory.
- A draft profile is built for a production deployment, or with
  `npm run build` when no deployment is set.
- Required files are missing, or required nested fields are missing or empty.
  Examples: `about.json` `intro.lead`, `stories.json`
  `detail.sections.outcome`, every story's title, challenge, approach and
  outcome, every skill's name and short label.
- Overrides don't line up with the shared facts. For example: an experience
  entry has no summary or tags, an override points at an unknown entry, a
  selected project has no shared facts or incomplete copy, or the same
  project is selected twice.
- The hero lines don't match `jobTitle`.
- A keyboard board in `skills.json` has no `label`, `ariaLabel` or `title`.
- A resume URL or `PORTFOLIO_SITE_URL` isn't valid HTTPS. These are parsed
  with the URL API: `PORTFOLIO_SITE_URL` must be a bare origin, and
  credentials are rejected. A Google Drive download link is rejected as a
  resume URL (use the share link). `site.json` must not contain `siteUrl`.
- A declared Open Graph image doesn't exist, or isn't png, jpg or webp.

Ids inside records (skill ids, story ids, related skills) are defined in
code. `src/content/profile/activeProfile.test.ts` checks that the active
profile's content covers them all.

Drafts can be previewed but never published:

| How it's built | Draft profile | Indexable |
| --- | --- | --- |
| `npm run dev` | allowed | no |
| `npm run build:preview` | allowed | no |
| Vercel preview (`VERCEL_ENV=preview`) | allowed | no |
| `npm run build`, no deployment set | **fails** | no |
| Production deployment | **fails** | only if published and `PORTFOLIO_SITE_URL` is set |

Indexing rules are in `docs/SEO.md`.

## Profile assets

### Resume

Resumes are external links, for example a Google Drive file shared with
"anyone with the link". Each profile has its own variable
(`VITE_FRONTEND_RESUME_URL`, `VITE_FULLSTACK_RESUME_URL`). The active
profile's URL is validated as HTTPS and used in three places:

- the nav Resume link (`EXPERIENCE_CV_PDF_URL` ← `activeProfile.resumeUrl`),
  a standard anchor that opens in a new tab with `rel="noopener noreferrer"`
  and an accessible "(opens in a new tab)" label;
- the runtime constant;
- the semantic fallback.

When the variable is unset, the Resume link isn't rendered at all. No PDF is
stored or published by the build.

### Open Graph image

Open Graph images live in `src/content/profiles/<id>/assets/`, never in
`public/`. Everything in `public/` is copied into every build, so an inactive
profile's image would be published.

```json
// profile.json
"seo": {
  "openGraph": {
    "image": { "file": "og-image.png", "alt": "…", "width": 1200, "height": 630 }
  }
}
```

The plugin publishes only the active profile's image, at a profile-specific,
content-hashed path such as `/og/frontend-3f2a9c1d0b.png`. Replacing the image
changes the URL, so social caches never keep showing a stale or other
profile's preview. `og:image` needs `PORTFOLIO_SITE_URL`, because it must be an absolute
URL.

## Build and deployment

1. **Vercel:** `VERCEL_ENV` is detected automatically, so production
   deployments are `production` and branch deployments are `preview`.
   **Other hosts:** set `PORTFOLIO_DEPLOYMENT=production` for the production
   build only.
2. Set `VITE_PORTFOLIO_PROFILE` (optional) and the active profile's
   `VITE_*_RESUME_URL` in the production environment.
3. Run `npm run build`. It fails before writing `dist/` if the profile is
   invalid, incomplete or a draft. It logs the profile, the deployment and
   whether the pages are indexable. It warns if a production deployment ends
   up noindex.
4. Deploy `dist/`.

## Publishing the Full Stack profile

The content is complete but is a draft. To publish it:

1. Confirm or rewrite every item in `profiles/fullstack/README.md` from
   confirmed facts: the intro and expertise copy, the BE skills (keep only
   real experience) and the two draft BE stories (replace "Draft learning
   scenario" outcomes with real ones, or remove the stories).
2. Review `profile.json`: `jobTitle` (equal to the hero lines), `seo`,
   `structuredData.knowsAbout`, and add an Open Graph image if one exists.
3. Set `VITE_FULLSTACK_RESUME_URL` if there is a resume.
4. Add any new projects as shared facts in `en/projects/<id>.json` and in
   `PROJECT_IDS` / `PROJECT_ACCENTS` (`projectBookData.ts`).
5. Check:
   - `VITE_PORTFOLIO_PROFILE=fullstack npm test`;
   - `npm run typecheck:profiles`;
   - a preview deployment in a real browser.
6. Set `"status": "published"`, switch the production
   `VITE_PORTFOLIO_PROFILE`, and follow the SEO migration checklist in
   `docs/SEO.md`.

### Code-level assumptions

Some parts of the site depend on content structure that is fixed in code.
These are the extension points to check before a new profile can use them:

| Area | Where it is fixed | What a new profile needs |
| --- | --- | --- |
| About hero | `AboutIntroTypography.tsx` (three animated slots) | Exactly three lines (`lineOne`, `lineTwo`, `lineThree`); long lines need a visual check at 1280×720 |
| Keyboard boards | `KNOWN_SKILL_BOARD_CATEGORIES` and `SKILL_CATALOG` in `skillCatalog.ts` (keys, colors, widths, groups per board) | `skills.json` `categories.boards` chooses the boards; its key order is the control order. A new board kind is a code change |
| Keyboard skills | `skillCatalog.ts`; placement in `keyboardLayout.ts` (5 × 4) | `skills.json` `items` must cover every skill on its boards, and `groups` every group they use; each board must fill 20 cells. One id may sit on several boards; `items.<id>.boards.<board>` refines its copy there |
| Engineering Stories | `STORY_CATALOG` in `storyCatalog.ts` (ids, order, board, cover, related skills) | A profile shows the stories it has copy for, in catalog order. A story's board must be one of the profile's boards, and its related skills must be on that board; `categoryLabels` must cover its board |
| Experience years | Shared `en/experience.json` | Nothing; the timeline years come from shared facts |
| Projects Book | `PROJECT_IDS`, `PROJECT_ACCENTS`; page count follows `order` | Selected ids must exist; the texture cache is in memory and keyed by id, so a build-time switch can't serve stale pages |
| Resume | `VITE_<PROFILE>_RESUME_URL` | Set the variable; unset hides the link |
| Metadata | `profile/seo.ts` | Set `profile.json` `seo` and `structuredData` |

## Required checks (CI)

Run these before merging any content or profile change. They pass with no
env file, so a clean CI checkout needs no configuration:

```sh
npx tsc -b
npm run typecheck:profiles                      # every profile's JSON against the contracts
npm run lint
VITE_PORTFOLIO_PROFILE=frontend npm test
VITE_PORTFOLIO_PROFILE=fullstack npm test
VITE_PORTFOLIO_PROFILE=frontend npm run build
VITE_PORTFOLIO_PROFILE=fullstack npm run build:preview   # drafts: preview only
```

`npm run typecheck:profiles` should be a required check: `tsc -b` alone only
sees the Frontend profile's JSON.

## Tests

Fixtures in `profile/__fixtures__/` are fictional and are never imported by
the app or bundled. They contain two complete profiles, `frontend` and an
alternate `fullstack` whose strings all carry a marker. A test fails if the
marker shows up where it shouldn't.

- **`profileConfig.test.ts`:**
  - profile ids;
  - the deployment matrix: production, Vercel preview, development, unknown,
    preview mode and missing domain;
  - URL validation and per-profile resume URLs;
  - hashed Open Graph paths;
  - nested-field and cross-reference validation;
  - a complete alternate profile.
- **`seo.test.ts`:**
  - head tags and `og:locale`;
  - the stable canonical URL and `@id`s;
  - the ProfilePage / WebSite / Person graph, parsed back from the HTML;
  - noindex rules, robots.txt and sitemap.xml.
- **`semanticFallback.test.ts`:**
  - every section is present, in profile order, with accessible new-tab
    links;
  - only the active profile is rendered;
  - the fallback is visible without JavaScript.
- **`realProfiles.test.ts`:** the real content of every profile in one run,
  against the code-level catalogs:
  - each profile's boards (FE / AI, FE / BE / AI), skill copy, group
    labels and a full 20-cell layout per board;
  - stories, their boards and related skills;
  - development and preview resolution (noindex) for both profiles; the
    Full Stack draft rejected for production;
  - Full Stack metadata, fallback and resume variable; shared identity;
  - no backend draft content in the Frontend profile; no invented backend
    work in Full Stack experience and projects.
- **`activeProfile.test.ts`:** the real content of the active profile,
  independent of configuration:
  - the visible titles, SEO and fallback all match;
  - skill and story ids cover the code;
  - profile content is only imported through `@profile`;
  - `public/` contains no profile assets.
- **`profileBuild.test.ts`:** real Vite builds of a throwaway fixture project:
  - a production deployment: indexable, hashed OG image, sitemap, fallback,
    and the same resume URL in the HTML and the bundle;
  - a Vercel preview and a local build: noindex;
  - a draft profile fails for production but builds as a preview;
  - a full alternate-profile build switches selection, content, metadata and
    resume, while the identity stays the same;
  - no inactive-profile leakage in any of them.
