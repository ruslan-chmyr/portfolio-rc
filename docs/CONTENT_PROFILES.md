# Content profiles

The portfolio can present the same person under different professional
profiles. Each build serves exactly one profile, chosen at build time. There is
no profile switch in the UI, and every profile uses the same URL.

| Profile | Status | Notes |
| --- | --- | --- |
| `frontend` | published | Default. Senior Frontend Engineer, the current site. |
| `fullstack` | draft | Placeholder only. It has no content and cannot be built. |

## Directory structure

```
src/content/
├── en/                         # Shared facts, identical for every profile
│   ├── site.json               # Name, verified siteUrl, og locale, public portrait
│   ├── common.json             # Common UI labels
│   ├── navigation.json
│   ├── contact.json            # Email, social links, form copy
│   ├── footer.json
│   ├── experience.json         # Employers, roles, periods, years, ids
│   └── projects/
│       ├── index.json          # Book UI labels and case-study field labels
│       └── <project-id>.json   # Confirmed facts: title, category, technologies,
│                               # images and alt text, confidentiality, links
├── profiles/
│   ├── frontend/               # Published profile
│   │   ├── profile.json        # Manifest: status, jobTitle, seo, structuredData
│   │   ├── about.json          # Hero words, greeting, intro, expertise
│   │   ├── intro.json          # Intro caption
│   │   ├── skills.json         # Keyboard skill copy and FE / AI board labels
│   │   ├── stories.json        # Engineering Stories copy
│   │   ├── experience.json     # Summary and tags per experience entry id
│   │   ├── projects.json       # coverYears, order (selection) and per-project copy
│   │   └── assets/             # Optional: Open Graph image
│   └── fullstack/              # Draft placeholder (manifest + README only)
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
  (`order`), the cover period (`coverYears`), and the presentation copy for
  each project (`subtitle`, `overview`, `role`, `challenge`, `contributions`).
  Titles, categories, technologies, images and confidentiality notices stay
  shared.

`src/content/index.ts` keeps its original exports (`aboutContent`,
`experienceContent`, `projectCaseStudies` and the rest), so components don't
know that profiles exist.

The About hero words use profile-neutral keys: `heroWords.seniority`,
`heroWords.discipline` and `heroWords.role`, for example
Senior / Frontend / Engineer. Read together they must equal `profile.json`
`jobTitle`; the build checks this.

## Configuration

| Variable | Purpose |
| --- | --- |
| `VITE_PORTFOLIO_PROFILE` | `frontend` \| `fullstack`. Unset = `frontend`. |
| `VITE_FRONTEND_RESUME_URL` | HTTPS resume URL for the frontend profile. Unset = no Resume link. |
| `VITE_FULLSTACK_RESUME_URL` | HTTPS resume URL for the fullstack profile. |
| `PORTFOLIO_DEPLOYMENT` | `production` \| `preview` \| `development`. Unset = `VERCEL_ENV`, else `unknown`. |

Set them in the shell, in `.env` / `.env.local`, or in the hosting
provider's build settings. See `.env.example`.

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

TypeScript checks `@profile/*` against `profiles/frontend/` (`tsconfig.app.json`
`paths`). A new profile must use the same file shapes.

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
- The hero words don't match `jobTitle`.
- A resume URL or `siteUrl` isn't valid HTTPS. These are parsed with the URL
  API: `siteUrl` must be a bare origin, and credentials are rejected.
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
| Production deployment | **fails** | only if published and `siteUrl` is set |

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
profile's preview. `og:image` needs `siteUrl`, because it must be an absolute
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

## Activating the Full Stack profile

1. Write the content from confirmed facts only. Copy the structure of
   `profiles/frontend/`:
   - **About:** `about.json`, with `heroWords.discipline` for example
     "Full Stack".
   - **Intro:** `intro.json`.
   - **Skills:** `skills.json`.
   - **Engineering Stories:** `stories.json`.
   - **Experience:** `experience.json`, a summary and tags for every shared
     entry id.
   - **Projects:** `projects.json`, with the selection, cover period and copy.
2. Fill in `profile.json`: `jobTitle` (equal to the hero words), `seo`,
   `structuredData.knowsAbout`, and the Open Graph image if one exists.
3. Set `VITE_FULLSTACK_RESUME_URL` if there is a resume.
4. Add any new projects as shared facts in `en/projects/<id>.json` and in
   `PROJECT_IDS` / `PROJECT_ACCENTS` (`projectBookData.ts`).
5. Check the code-level assumptions below that the new content touches.
6. Preview with `VITE_PORTFOLIO_PROFILE=fullstack npm run dev`,
   `npm run build:preview` or a Vercel preview deployment. To type-check the
   new JSON shapes, temporarily point the `@profile/*` path in
   `tsconfig.app.json` at `profiles/fullstack/*` and run `npx tsc -b`.
   Run `VITE_PORTFOLIO_PROFILE=fullstack npm test`: `activeProfile.test.ts`
   checks the new content against the code-level skill and story ids.
7. Set `"status": "published"`, switch the production environment variable,
   and follow the SEO migration checklist in `docs/SEO.md`.

### Code-level assumptions

Some parts of the site depend on content structure that is fixed in code.
These are the extension points to check before a new profile can use them:

| Area | Where it is fixed | What a new profile needs |
| --- | --- | --- |
| About hero words | `AboutIntroTypography.tsx` (three animated slots) | Exactly three words (`seniority`, `discipline`, `role`); long words need a visual check at 1280×720 |
| Keyboard skills | `SkillId` and the keyboard layout in `skillsConfig.ts` | `skills.json` must cover every `SkillId`; new or removed skills change the keyboard geometry in code |
| FE / AI boards | `SKILL_BOARD_CATEGORIES` | Labels are profile copy; adding a board is a code change |
| Engineering Stories | `storiesConfig.ts` (ids, order, cover, related skills) | `stories.json` must cover every story id; related skills are mapped in code |
| Experience years | Shared `en/experience.json` | Nothing; the timeline years come from shared facts |
| Projects Book | `PROJECT_IDS`, `PROJECT_ACCENTS`; page count follows `order` | Selected ids must exist; the texture cache is in memory and keyed by id, so a build-time switch can't serve stale pages |
| Resume | `VITE_<PROFILE>_RESUME_URL` | Set the variable; unset hides the link |
| Metadata | `profile/seo.ts` | Set `profile.json` `seo` and `structuredData` |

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
