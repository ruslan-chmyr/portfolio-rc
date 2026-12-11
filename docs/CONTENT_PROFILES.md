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
│   ├── site.json               # Name and verified production URL (siteUrl)
│   ├── common.json             # Common UI labels
│   ├── navigation.json
│   ├── contact.json            # Email, social links, form copy
│   ├── footer.json
│   ├── experience.json         # Employers, roles, periods, years, ids
│   └── projects/
│       ├── index.json          # Book UI labels
│       └── <project-id>.json   # Confirmed facts: title, category, technologies,
│                               # images and alt text, confidentiality, links
├── profiles/
│   ├── frontend/               # Published profile
│   │   ├── profile.json        # Manifest: status, jobTitle, resume, seo, structuredData
│   │   ├── about.json          # Hero words, greeting, intro, expertise
│   │   ├── intro.json          # Intro caption
│   │   ├── skills.json         # Keyboard skill copy and FE / AI board labels
│   │   ├── stories.json        # Engineering Stories copy
│   │   ├── experience.json     # Summary and tags per experience entry id
│   │   ├── projects.json       # coverYears, order (selection) and per-project copy
│   │   └── assets/             # Optional: resume PDF, Open Graph image
│   └── fullstack/              # Draft placeholder (manifest + README only)
├── profile/
│   ├── profileConfig.ts        # Profile ids, contracts, the single resolver
│   ├── seo.ts                  # Head tags, JSON-LD, prerender, robots, sitemap
│   └── activeProfile.ts        # The resolved profile as the app sees it
├── index.ts                    # Combines shared facts with the active profile
└── types.ts                    # Content contracts
```

Profile content only changes how things are presented. It never repeats
facts. Overrides are explicit and limited to the fields listed here:

- Experience: the profile supplies `summary` and `tags` for each shared entry
  id. Employer names, roles, periods and years stay shared.
- Projects: the profile chooses which projects appear and in what order
  (`order`). It also sets the cover period (`coverYears`) and the presentation
  copy for each project (`subtitle`, `overview`, `role`, `challenge`,
  `contributions`). Titles, categories, technologies, images and
  confidentiality notices stay shared.

`src/content/index.ts` keeps its original exports (`aboutContent`,
`experienceContent`, `projectCaseStudies` and the rest), so components don't
know that profiles exist.

## Configuration

```
VITE_PORTFOLIO_PROFILE=frontend   # frontend | fullstack; unset = frontend
```

Set it in the shell, in `.env` / `.env.local`, or in the hosting
provider's build settings. See `.env.example`.

### Single resolution

`config/portfolioProfilePlugin.ts` resolves the profile once, in Vite's
`config` hook. It loads the variable with Vite's `loadEnv` for the current
mode and calls `resolvePortfolioProfile` from `profileConfig.ts`. The same
result then feeds all of the following:

- **Content bundling:** the `@profile` alias points at
  `src/content/profiles/<id>/`, so only the active profile's JSON is bundled.
- **The app:** `__PORTFOLIO_PROFILE__` (`{ id, indexable, resumeUrl }`),
  read through `activeProfile.ts`.
- **`index.html`:** the title, head metadata, JSON-LD and prerendered content.
- **The build output:** profile assets, `robots.txt` and `sitemap.xml`.
- **Vitest:** `vitest.config.ts` uses the same plugin.

TypeScript checks `@profile/*` against `profiles/frontend/` (`tsconfig.app.json`
`paths`). A new profile must use the same file shapes.

## Validation and publication

The resolver throws a `ProfileConfigError` with a clear message, and the build
stops, when:

- `VITE_PORTFOLIO_PROFILE` is not a known id.
- `profile.json` is missing, or its `id` doesn't match its directory.
- The profile is `draft` and the build mode is `production` (`npm run build`).
- Required files are missing, or required manifest fields are empty.
- Overrides don't line up with the shared facts. For example: an experience
  entry has no summary, an override points at an unknown entry, a selected
  project has no shared facts or incomplete copy, or the same project is
  selected twice.
- A declared resume or Open Graph image file doesn't exist, the resume isn't a
  PDF, or the image isn't png, jpg or webp.
- `en/site.json` `siteUrl` is set but isn't an https origin.

| Command | Mode | Draft allowed | Indexable |
| --- | --- | --- | --- |
| `npm run dev` | development | yes | no (`noindex`) |
| `npm run build:preview` | preview | yes | no (`noindex`) |
| `npm run build` | production | **no** | only if `published` |

A page is indexable only when the profile is `published` and the build mode is
`production`. Every other build carries `<meta name="robots" content="noindex, nofollow">`
in the HTML itself. `robots.txt` is never used to block these builds.

## Profile assets (resume, Open Graph image)

Profile assets live in `src/content/profiles/<id>/assets/`, never in
`public/`. Everything in `public/` is copied into every build, so an inactive
profile's files would be published.

```json
// profile.json
"resume": "ruslan-chmyr-resume.pdf",
"seo": {
  "openGraph": {
    "image": { "file": "og-image.png", "alt": "…", "width": 1200, "height": 630 }
  }
}
```

The plugin publishes only the active profile's files, at stable paths:
`/resume.pdf` and `/og-image.<ext>`. It serves them from the dev server too.
The Resume link in the nav reads `activeProfile.resumeUrl`. While `resume` is
`null`, the link shows "Resume coming soon" (the current behaviour). The
Open Graph image needs `siteUrl`, because `og:image` must be an absolute URL.

## Build and deployment

1. Set `VITE_PORTFOLIO_PROFILE` in the production environment. Unset means
   `frontend`.
2. Run `npm run build`. It fails before writing `dist/` if the profile is
   invalid, incomplete or a draft.
3. Deploy `dist/`. To preview a draft profile, deploy a
   `npm run build:preview` output, which is noindex, to a preview URL.

## Activating the Full Stack profile

1. Write the content from confirmed facts only. Copy the structure of
   `profiles/frontend/`:
   - **About:** `about.json`. In `heroWords`, the `frontend` slot holds the
     discipline (for example "Full Stack").
   - **Intro:** `intro.json`.
   - **Skills:** `skills.json`.
   - **Engineering Stories:** `stories.json`.
   - **Experience:** `experience.json`, a summary for every shared entry id.
   - **Projects:** `projects.json`, with the selection, cover period and copy.
2. Fill in `profile.json`:
   - `jobTitle`, which must equal the hero words.
   - `seo`.
   - `structuredData.knowsAbout`.
   - `resume` and the Open Graph image, if they exist.
3. Add any new projects as shared facts in `en/projects/<id>.json` and in
   `PROJECT_IDS` / `PROJECT_ACCENTS` (`projectBookData.ts`).
4. Check the code-level assumptions below that the new content touches.
5. Preview with `VITE_PORTFOLIO_PROFILE=fullstack npm run dev` or
   `npm run build:preview`. To type-check the new JSON shapes, temporarily
   point the `@profile/*` path in `tsconfig.app.json` at
   `profiles/fullstack/*` and run `npx tsc -b`.
6. Set `"status": "published"`, switch the production environment variable,
   and follow the SEO migration checklist in `docs/SEO.md`.

### Code-level assumptions

Some parts of the site depend on content structure that is fixed in code.
These are the extension points to check before a new profile can use them:

| Area | Where it is fixed | What a new profile needs |
| --- | --- | --- |
| About hero words | `AboutIntroTypography.tsx`, `AboutContent.heroWords` | Exactly three words (`senior`, `frontend`, `engineer` keys); long words need a visual check at 1280×720 |
| Keyboard skills | `SkillId` and the keyboard layout in `skillsConfig.ts` | `skills.json` must cover every `SkillId`; new or removed skills change the keyboard geometry in code |
| FE / AI boards | `SKILL_BOARD_CATEGORIES` | Labels are profile copy; adding a board is a code change |
| Engineering Stories | `storiesConfig.ts` (ids, order, cover, related skills) | `stories.json` must cover every story id; related skills are mapped in code |
| Experience years | Shared `en/experience.json` | Nothing; the timeline years come from shared facts |
| Projects Book | `PROJECT_IDS`, `PROJECT_ACCENTS`; page count follows `order` | Selected ids must exist; the texture cache is in memory and keyed by id, so a build-time switch can't serve stale pages |
| Resume | `EXPERIENCE_CV_PDF_URL` ← `activeProfile.resumeUrl` | Set `profile.json` `resume` |
| Metadata | `profile/seo.ts` | Set `profile.json` `seo` and `structuredData` |

## Tests

- **`profile/profileConfig.test.ts`:** profile resolution: the default, an
  explicit choice, invalid ids, and draft or incomplete profiles being
  rejected. It uses the fixtures in `profile/__fixtures__/`. They are
  fictional, never imported by the app, and never bundled.
- **`profile/seo.test.ts`:** SEO output: the canonical URL and Person `@id`
  stay the same across profiles, profile-specific JSON-LD, noindex,
  robots.txt and sitemap.xml.
- **`profile/frontendProfile.test.ts`:** checks against the real content:
  - The visible text matches the SEO metadata.
  - The resume link and Open Graph image come from the profile.
  - Profile content is only imported through `@profile`.
  - `public/` contains no profile assets.
- **`profile/profileBuild.test.ts`:** real Vite builds of a throwaway fixture
  project. Draft content and assets never reach the output, and a production
  build of a draft fails.
