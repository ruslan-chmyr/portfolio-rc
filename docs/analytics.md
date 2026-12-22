# Analytics & performance monitoring

Privacy-conscious usage analytics with [Umami Cloud](https://umami.is) and
real-user performance data with
[Vercel Speed Insights](https://vercel.com/docs/speed-insights). Both are
**off unless configured**, never run in tests, and stay off in local and
preview builds unless explicitly allowed.

Contents: [Architecture](#architecture) · [Events](#event-catalog) ·
[Configuration](#configuration) · [Umami setup](#umami-cloud-setup) ·
[Vercel](#vercel-deployment) · [Speed Insights](#vercel-speed-insights) ·
[UTM campaigns](#utm-campaigns) · [Adding events](#adding-an-event) ·
[Excluding your own traffic](#excluding-personal-and-development-traffic) ·
[Privacy](#privacy) · [Verification](#manual-verification-checklist)

## Architecture

```
.env / Vercel env ──► config/portfolioProfilePlugin.ts
                        └─ resolveAnalyticsConfig()   src/shared/analytics/analyticsConfig.ts
                             └─ __PORTFOLIO_ANALYTICS__ (build-time constant)
                                   │
src/app/analytics/portfolioAnalytics.ts ── `analytics` singleton (createAnalytics)
   ├─ main.tsx → startPageAnalytics()     Umami script, scroll depth, engaged visit, Speed Insights
   ├─ PortfolioNav → useSectionViewAnalytics()   section_view, resume, nav contact links
   ├─ SkillsSection                        skill_interaction, skill_board_switch, story_open
   ├─ ProjectBookScene / ProjectsSection   projects_book_navigate, project_open
   ├─ ContactLinks / ContactForm           github / linkedin / contact clicks, form sent
   └─ ContactFooter → PrivacySettings      privacy notice + analytics switch
```

| Module | Role |
| --- | --- |
| `src/shared/analytics/analyticsConfig.ts` | The single resolver. Self-contained (runs in the Vite plugin). Decides whether Umami / Speed Insights are on. |
| `src/shared/analytics/analyticsEvents.ts` | Event catalog: names, property types and validation rules. |
| `src/shared/analytics/createAnalytics.ts` | The service: script injection, buffering, validation, consent, `track` / `trackOnce`. |
| `src/shared/analytics/analyticsConsent.ts` | Stored choice, GPC / Do Not Track, consent modes. |
| `src/shared/analytics/sanitizeUrl.ts` | Keeps only UTM parameters in URLs; strips referrer queries. |
| `src/shared/analytics/engagement.ts` | Pure controllers: scroll milestones, visible-time engagement, section dwell. |
| `src/shared/analytics/speedInsights.ts` | Deferred, consent-aware Speed Insights injection. |
| `src/app/analytics/*` | App wiring: the singleton, page-level start, section hook. |

Design rules:

- **One entry point.** UI code calls `analytics.track(name, props)` or
  `analytics.trackOnce(key, name, props)`. Nothing else touches `window.umami`.
- **Typed and validated.** Event names and properties are TypeScript types; at
  runtime every payload is checked against the catalog (known event, exact
  property set, enum values or slug ids). Invalid payloads are dropped, with a
  console warning in `npm run dev`.
- **Never in the way.** `track` never throws and never awaits; the tracker
  script is `async`/`defer`; outbound links and the resume open exactly as
  before (the event is queued synchronously in the click handler). A blocked
  or failing script marks the service `unavailable` and later calls are no-ops.
- **No duplicates.** The script is injected once (id `portfolio-umami`, also
  guarding against HMR / a second instance). Page-level tracking starts in
  `main.tsx`, outside React, so Strict Mode cannot double it. Hooks only
  report *changes* after mount, and once-per-visit events use `trackOnce`.
- **Context.** `profile` (the build's profile, `frontend` / `fullstack`) and
  `language` (from `<html lang>`, currently `en`) are added automatically to
  the events that declare them.
- **Cheap when off.** With analytics disabled, no script, no scroll or
  visibility listeners and no timers are created.

## Event catalog

Identifiers are stable, language-independent slugs: project ids
(`src/content/en/projects/<id>.json`), skill ids and boards (`fe`, `be`, `ai`,
`src/features/skills/model/skillCatalog.ts`), story ids
(`src/features/skills/model/storyCatalog.ts`).

| Event | Properties | Fired when |
| --- | --- | --- |
| `section_view` | `section` (`about`, `skills`, `experience`, `projects`, `contact`), `profile` | The section has been the navigation's **active section for 1 s** while the tab is visible. Once per section per visit. |
| `project_open` | `project_id`, `profile` | A project's spread is shown in the Projects Book (3D book or 2D fallback). Once per project per visit. |
| `projects_book_navigate` | `direction` (`next`, `previous`, `close`), `project_id` (project, `cover` or `back_cover`) | Every committed page change: drag, arrow keys, toolbar "close book", hidden a11y buttons, fallback buttons. |
| `story_open` | `story_id`, `profile` | An engineering story is opened from the carousel. |
| `skill_interaction` | `skill_id`, `board` | A skill stays inspected for 800 ms (hover, tap or keyboard). Once per skill and board per visit; keys swept over in passing are ignored. |
| `skill_board_switch` | `previous_board`, `current_board` | The visitor switches the keyboard board with the category selector. Board flips caused by opening/closing a story are not counted. |
| `resume_download` | `profile`, `language` | Any Resume link (top bar, rail, mobile menu) is clicked or middle-clicked. The resume opens in Google Drive's viewer in a new tab. |
| `github_click` | `placement` | GitHub link in Contact. |
| `linkedin_click` | `placement` | LinkedIn link in Contact. |
| `contact_click` | `method` (`email`, `email_copy`, `telegram`, `form`, `section_link`), `placement` | `email`: mailto link · `email_copy`: Copy button succeeded · `telegram`: Telegram link · `form`: message **sent successfully** (no field values) · `section_link`: a navigation "Contact" link. |
| `scroll_depth` | `percentage` (`25`, `50`, `75`, `100`) | The milestone is passed. Each once per visit. |
| `engaged_visit` | `profile` | 30 s of accumulated visible time on the page. Once per visit. |

`placement` values: `contact_section`, `contact_form`, `nav` (top bar),
`nav_rail` (desktop side rail), `nav_menu` (mobile menu),
`nav_mobile_shortcut` (mobile Contact shortcut).

Defined in the catalog but **not wired**, because the functionality does not
exist in the app (no artificial UI was added):

| Event | Why not wired |
| --- | --- |
| `project_demo_click`, `project_github_click` | Project pages render no links today (no case study has `links`, and the book does not display them). Call `analytics.track('project_demo_click', { project_id })` from the link's click handler when links are added. |
| `profile_switch` | The profile is fixed at build time (`VITE_PORTFOLIO_PROFILE`); visitors cannot switch it. |
| `language_change` | The site ships one language (`en`). |

### How section views work

The navigation already computes the active section with priority rules built
for the GSAP scenes (`detectActivePortfolioSection`): the intro reports no
section; the pinned Skills scene counts only once it fully covers About
(`data-skills-handoff="settled"`); Projects counts only once its wipe owns the
chrome, not while it is mid-wipe; otherwise a probe at 35% of the viewport
decides. `section_view` reuses that state and adds a 1 s dwell, so a section
counts only when the visitor has actually arrived, not when the component
mounts, not during a navigation jump that flies through sections, and not
when scrolling flickers across a boundary.

### How scroll depth works

Depth is `scrollY / (scrollHeight − innerHeight)`. GSAP ScrollTrigger pins add
their scroll distance to the document as pin spacing, so the pinned Skills
hold and the Projects wipe count toward depth like ordinary scroll. Measuring
starts only after the intro hands over native scroll
(`html.portfolio-native-scroll`), reads layout at most once per animation
frame on passive scroll events, and stops listening once 100% is reached.
Within 4 px of the end counts as 100%. A navigation jump (for example the
Contact link) can pass several milestones at once; each is reported once.

## Configuration

All variables are public and build-time: change them, then redeploy.

| Variable | Values | Default | Effect |
| --- | --- | --- | --- |
| `VITE_ANALYTICS_ENABLED` | `true` / `false` | `false` | Master switch for Umami. |
| `VITE_UMAMI_WEBSITE_ID` | UUID | — | Umami website ID. Missing = off. |
| `VITE_UMAMI_SCRIPT_URL` | https URL | — | Tracker script, e.g. `https://cloud.umami.is/script.js`. Missing = off. |
| `VITE_ANALYTICS_ALLOW_NON_PRODUCTION` | `true` / `false` | `false` | Also allow local, preview and dev-server builds. |
| `VITE_ANALYTICS_CONSENT_MODE` | `opt-out` / `opt-in` | `opt-out` | See [Privacy](#privacy). |
| `VITE_SPEED_INSIGHTS_ENABLED` | `true` / `false` | on (Vercel production) | `false` turns Speed Insights off. |

**Umami is on only when all hold:** `VITE_ANALYTICS_ENABLED=true`, both Umami
values set, a production deployment (`VERCEL_ENV=production`, or
`PORTFOLIO_DEPLOYMENT=production` on other hosts) or
`VITE_ANALYTICS_ALLOW_NON_PRODUCTION=true`, and not a test run (Vitest's
`test` mode always disables it). In production with `PORTFOLIO_SITE_URL` set,
the tracker is also limited to that hostname (`data-domains`), so a copy of
the bundle served elsewhere never reports.

Malformed values (not `true`/`false`, a website ID that is not a UUID, a
non-https script URL, an unknown consent mode) **stop the build** with a
message, like every other variable in this project. Missing values simply
leave analytics off.

`npm run build` prints the outcome:

```
[analytics] Umami on (example.com) · Speed Insights on · consent opt-out
[analytics] Umami off (VITE_ANALYTICS_ENABLED is not "true"; …) · Speed Insights off · consent opt-out
```

## Umami Cloud setup

1. Create an account at <https://cloud.umami.is> (choose the data region you
   prefer; EU hosting simplifies the privacy review).
2. **Settings → Websites → Add website.** Name: the portfolio. Domain: the
   production domain only (the host of `PORTFOLIO_SITE_URL`, e.g.
   `example.com`).
3. Open the website → **Edit** → copy the **Website ID**.
4. From **Tracking code**, copy the script `src`. For Umami Cloud it is
   `https://cloud.umami.is/script.js`. Do **not** paste the snippet into
   `index.html`: the app injects it.
5. Optional: create a second website (e.g. "portfolio-preview") for
   verification builds, so test traffic never mixes with production.
6. Optional: **Settings → Teams** to share read access.

Umami reports used by this integration: Overview (views, visitors, visits,
bounce rate, visit duration), Referrers, UTM / Campaigns, Locations,
Environment (browsers, OS, devices), **Events** (custom events and their
properties; use *Event data* to break down by `project_id`, `section`, …).
Consider **Goals** for `resume_download` and `contact_click`, and a
**Funnel**: `section_view` (projects) → `project_open` → `resume_download`.

## Vercel deployment

Project → Settings → Environment Variables:

| Variable | Production | Preview | Development |
| --- | --- | --- | --- |
| `VITE_ANALYTICS_ENABLED` | `true` | leave unset | leave unset |
| `VITE_UMAMI_WEBSITE_ID` | production website ID | (optional: preview website ID) | — |
| `VITE_UMAMI_SCRIPT_URL` | `https://cloud.umami.is/script.js` | (optional) | — |
| `VITE_ANALYTICS_ALLOW_NON_PRODUCTION` | — | only to verify a preview, with the preview website ID | — |
| `PORTFOLIO_SITE_URL` | your domain (already required for SEO) | optional | — |

Scope the values to **Production**, not "All environments". Even if a preview
build gets them, it stays off unless `VITE_ANALYTICS_ALLOW_NON_PRODUCTION=true`
is also set. Redeploy after changing any variable.

If a Content Security Policy is added later, allow `script-src` and
`connect-src` for the script host (`https://cloud.umami.is`) and the endpoint
the tracker posts to (confirm it in the Network tab), plus `'self'` for
`/_vercel/speed-insights/*`.

## Vercel Speed Insights

- Package: `@vercel/speed-insights` (framework-agnostic `injectSpeedInsights`,
  which is the integration for a Vite SPA; the React component wraps the same
  call). It is loaded lazily in its own small chunk, after the `load` event
  and on browser idle, so it never competes with LCP, the intro animation or
  the Three.js scenes. It reports one route, `/`.
- **Activate:** Vercel dashboard → the project → **Speed Insights** → Enable.
  Then redeploy. Without this step, `/_vercel/speed-insights/script.js` does
  not exist and the reporter silently does nothing.
- Runs for Vercel production builds (`VERCEL_ENV=production`), or previews with
  `VITE_ANALYTICS_ALLOW_NON_PRODUCTION=true`. Never locally (no `VERCEL_ENV`)
  or in tests. `VITE_SPEED_INSIGHTS_ENABLED=false` turns it off.
- Metrics: LCP, INP, CLS, FCP, TTFB (some breakdowns need Speed Insights Plus).
  Data appears after a few days of real visitors.
- Same privacy rules as Umami: it waits for consent where required, stops
  reporting when the visitor turns analytics off, and report URLs keep only
  UTM parameters.
- What to watch for this site: **LCP** (About typography and portrait after
  the intro), **INP** on mobile (book page drags, keyboard taps, the story
  carousel), **CLS** around the Skills/Projects pin hand-offs and late font
  loading. Compare mobile against desktop: the WebGL fluid intro and the 3D
  scenes are the most likely costs on low-end phones.

## UTM campaigns

Umami reads the five standard parameters (`utm_source`, `utm_medium`,
`utm_campaign`, `utm_content`, `utm_term`) from the landing URL and reports
them under **UTM** / campaigns; no extra configuration is needed. The app
never rewrites the URL while navigating sections (navigation is in-page
scrolling), and the profile is fixed per build, so the parameters stay in the
address for the whole visit and every event of the session is attributed to
the campaign. Existing parameters (`?perf`, `?fluidDebug`) keep working; they
are simply removed from what analytics records.

Rules for campaign values: lowercase, `-` or `_` instead of spaces, no names,
emails, phone numbers or company-internal ids. Values containing `@` or `/`,
or longer than 100 characters, are dropped before sending.

Replace `https://example.com` with your domain:

| Channel | Example URL |
| --- | --- |
| LinkedIn profile (Featured / website field) | `https://example.com/?utm_source=linkedin&utm_medium=profile&utm_campaign=portfolio` |
| LinkedIn post | `https://example.com/?utm_source=linkedin&utm_medium=social&utm_campaign=launch_post` |
| Djinni profile | `https://example.com/?utm_source=djinni&utm_medium=job_board&utm_campaign=profile` |
| DOU (profile or forum) | `https://example.com/?utm_source=dou&utm_medium=job_board&utm_campaign=profile` |
| GitHub profile README | `https://example.com/?utm_source=github&utm_medium=profile&utm_campaign=readme` |
| CV / resume PDF | `https://example.com/?utm_source=cv&utm_medium=pdf&utm_campaign=frontend_cv` (use `fullstack_cv` for the other profile) |
| Direct recruiter outreach | `https://example.com/?utm_source=outreach&utm_medium=email&utm_campaign=recruiter_outreach` |
| Job application (form / cover letter) | `https://example.com/?utm_source=job_application&utm_medium=application&utm_campaign=2026_search&utm_content=cover_letter` |

To compare several applications, use a neutral code in `utm_content` (e.g.
`utm_content=app_014`) and keep the mapping in your own notes, never a company
or person name in the URL.

## Adding an event

1. Add the name and property types to `AnalyticsEventMap` in
   `src/shared/analytics/analyticsEvents.ts`.
2. Add its validation rules to `ANALYTICS_EVENT_SCHEMA` (TypeScript requires
   one rule per property). Prefer `oneOf([...])` enums or `id` slugs; never
   free text. Properties named `profile` / `language` are filled from context.
3. Call it from the handler that owns the interaction:
   ```ts
   import { analytics } from '../../../app/analytics/portfolioAnalytics'
   analytics.track('project_demo_click', { project_id: entry.id })
   ```
   Use `trackOnce(key, …)` for "first time per visit" events. Do not track
   continuous signals (pointer moves, frames, scroll updates, key presses).
4. Add it to the catalog table above and a test in
   `src/shared/analytics/analyticsEvents.test.ts` (the catalog test fails until
   you do).

## Excluding personal and development traffic

- **Local development, tests, previews:** off by default (see
  [Configuration](#configuration)). Keep `VITE_ANALYTICS_ENABLED=false` in
  `.env`; when you need to verify, use `VITE_ANALYTICS_ALLOW_NON_PRODUCTION=true`
  with a separate Umami website ID.
- **Your own browsers on production:** open the site, then in the console run
  `localStorage.setItem('umami.disabled', 1)` (Umami's own switch; undo with
  `localStorage.removeItem('umami.disabled')`). Repeat per browser/device.
  Alternatively use the footer **Privacy** switch, or enable Global Privacy
  Control in your browser.
- **Bots / previews from link unfurlers:** Umami filters known bots. The
  `data-domains` restriction drops traffic from any host but production.

## Privacy

What is sent: page views (path + UTM parameters only), referrer (origin +
path, no query), screen size, browser language, and the custom events above.
Umami derives country, browser, OS and device server-side and does not use
cookies. What is **not** sent: names, emails, messages or any form field,
other query parameters, URL fragments, free text, IP addresses stored by this
app (the app stores none), fingerprints (none are computed), session
recordings or heatmaps (none exist).

Visitor controls:

- **Footer → Privacy** opens a dialog (native `<dialog>`, keyboard and screen
  reader accessible, copy in `src/content/en/footer.json`) that explains the
  above and offers an **Anonymous analytics** switch. The choice is stored in
  `localStorage` under `portfolio-analytics-consent` (`granted` / `denied`),
  a strictly necessary preference with no identifier.
- **Global Privacy Control** and **Do Not Track** always disable both Umami
  and Speed Insights; the dialog says so instead of showing the switch.
- Turning analytics off stops all further sends immediately (including
  Umami's own automatic sends, via its `data-before-send` hook) and Speed
  Insights reports. Turning it on loads the tracker if it was not loaded.

Consent modes (`VITE_ANALYTICS_CONSENT_MODE`):

- `opt-out` (default): cookie-free, anonymous analytics runs until the visitor
  turns it off. This is the usual basis for Umami-style analytics, but it is
  a legal judgement for your jurisdiction and audience.
- `opt-in`: nothing (Umami or Speed Insights) loads until the visitor turns
  analytics on in the Privacy dialog. There is no first-visit banner, so in
  this mode almost no traffic will be recorded; add a prompt first if you
  choose it.

**To review before production activation:**

1. Decide `opt-out` vs `opt-in` for your audience (EU/UK visitors: ePrivacy
   and GDPR; Umami describes itself as GDPR-compliant without consent, but
   confirm with your own assessment).
2. Choose the Umami Cloud data region and review Umami's and Vercel's data
   processing terms (both act as processors).
3. Review the dialog copy in `src/content/en/footer.json` (it names Umami and
   Vercel Speed Insights and lists what is recorded) and add your contact or a
   full privacy policy link if required.
4. The no-JavaScript fallback page has no analytics and no privacy dialog;
   nothing is tracked there.

## Manual verification checklist

Before activation (local):

- [ ] `npm test`, `npm run lint`, `npm run build` pass; the build prints
      `[analytics] Umami off (…)` without the variables.
- [ ] `npm run dev`: DevTools → Network shows no request to the Umami host or
      `/_vercel/speed-insights`.

Verification build (separate Umami website):

- [ ] `VITE_ANALYTICS_ENABLED=true VITE_ANALYTICS_ALLOW_NON_PRODUCTION=true VITE_UMAMI_WEBSITE_ID=<preview id> VITE_UMAMI_SCRIPT_URL=https://cloud.umami.is/script.js npm run build && npm run preview`
- [ ] Elements: exactly one `<script id="portfolio-umami" …>` with
      `data-website-id`, `data-do-not-track`, `data-exclude-hash`,
      `data-before-send`.
- [ ] Open `/?utm_source=test&utm_medium=check&perf` → Umami realtime shows a
      view with the UTM values and **no** `perf` parameter.
- [ ] Scroll through: `section_view` for about → skills → experience →
      projects → contact, `scroll_depth` 25/50/75/100, each once.
- [ ] Wait 30 s with the tab visible → one `engaged_visit`; with the tab hidden
      the timer pauses.
- [ ] Skills: switch board → `skill_board_switch`; rest on a key ~1 s →
      `skill_interaction`; open a story → `story_open`.
- [ ] Projects: turn pages → `projects_book_navigate` + `project_open` per
      project; mobile fallback buttons too.
- [ ] Resume, GitHub, LinkedIn, Telegram, email, copy, form send →
      matching events; links open immediately.
- [ ] Footer → Privacy → switch off → no further requests; reload → still
      off; switch on → requests resume.
- [ ] Block `cloud.umami.is` (DevTools request blocking or an ad blocker):
      the site behaves identically, no console errors from the app.
- [ ] Enable "Do Not Track" / GPC → no tracker request; dialog explains why.

Production:

- [ ] Variables set for Production only; redeployed; build log shows
      `Umami on (<your domain>)` and `Speed Insights on`.
- [ ] Umami realtime shows your visit (then exclude yourself, see above).
- [ ] A preview deployment shows no Umami / Speed Insights requests.
- [ ] Speed Insights enabled in the dashboard; data appears after real traffic.
