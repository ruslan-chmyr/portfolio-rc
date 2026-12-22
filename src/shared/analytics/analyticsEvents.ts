/**
 * The analytics event catalog: every event name, its properties and the
 * rule each property value must satisfy. Event payloads are validated here
 * before anything is sent, so only these names and these value shapes ever
 * reach Umami: no free text, no user input, no personal data.
 *
 * Adding an event: add it to `AnalyticsEventMap` and `ANALYTICS_EVENT_SCHEMA`
 * (TypeScript requires both), then call `analytics.track()` from the code that
 * owns the interaction. See docs/analytics.md.
 */

export const ANALYTICS_SECTIONS = ['about', 'skills', 'experience', 'projects', 'contact'] as const
export type AnalyticsSection = (typeof ANALYTICS_SECTIONS)[number]

export const ANALYTICS_PROFILES = ['frontend', 'fullstack'] as const
export type AnalyticsProfile = (typeof ANALYTICS_PROFILES)[number]

export const SCROLL_DEPTH_MILESTONES = [25, 50, 75, 100] as const
export type ScrollDepthMilestone = (typeof SCROLL_DEPTH_MILESTONES)[number]

export const BOOK_DIRECTIONS = ['next', 'previous', 'close'] as const
export type BookDirection = (typeof BOOK_DIRECTIONS)[number]

/** Where an outbound or contact control sits. */
export const ANALYTICS_PLACEMENTS = [
  'contact_section',
  'contact_form',
  'nav',
  'nav_rail',
  'nav_menu',
  'nav_mobile_shortcut',
] as const
export type AnalyticsPlacement = (typeof ANALYTICS_PLACEMENTS)[number]

export const CONTACT_METHODS = ['email', 'email_copy', 'telegram', 'form', 'section_link'] as const
export type ContactMethod = (typeof CONTACT_METHODS)[number]

/** Stable, language-independent identifier: lowercase slug (project, skill, story, board ids). */
export type AnalyticsId = string
/** BCP 47 primary language subtag, e.g. `en`. */
export type AnalyticsLanguage = string

export type AnalyticsEventMap = {
  section_view: { section: AnalyticsSection; profile: AnalyticsProfile }
  project_open: { project_id: AnalyticsId; profile: AnalyticsProfile }
  project_demo_click: { project_id: AnalyticsId }
  project_github_click: { project_id: AnalyticsId }
  projects_book_navigate: { direction: BookDirection; project_id: AnalyticsId }
  story_open: { story_id: AnalyticsId; profile: AnalyticsProfile }
  skill_interaction: { skill_id: AnalyticsId; board: AnalyticsId }
  skill_board_switch: { previous_board: AnalyticsId; current_board: AnalyticsId }
  profile_switch: { previous_profile: AnalyticsProfile; current_profile: AnalyticsProfile }
  resume_download: { profile: AnalyticsProfile; language: AnalyticsLanguage }
  github_click: { placement: AnalyticsPlacement }
  linkedin_click: { placement: AnalyticsPlacement }
  contact_click: { method: ContactMethod; placement: AnalyticsPlacement }
  language_change: { previous_language: AnalyticsLanguage; current_language: AnalyticsLanguage }
  scroll_depth: { percentage: ScrollDepthMilestone }
  engaged_visit: { profile: AnalyticsProfile }
}

export type AnalyticsEventName = keyof AnalyticsEventMap
export type AnalyticsEventProps<N extends AnalyticsEventName> = AnalyticsEventMap[N]

type Rule = (value: unknown) => boolean

const ID_PATTERN = /^[a-z0-9][a-z0-9_-]{0,63}$/
const LANGUAGE_PATTERN = /^[a-z]{2,3}$/

const id: Rule = (value) => typeof value === 'string' && ID_PATTERN.test(value)
const language: Rule = (value) => typeof value === 'string' && LANGUAGE_PATTERN.test(value)
const oneOf =
  (values: readonly (string | number)[]): Rule =>
  (value) =>
    (typeof value === 'string' || typeof value === 'number') && values.includes(value)

const section = oneOf(ANALYTICS_SECTIONS)
const profile = oneOf(ANALYTICS_PROFILES)
const placement = oneOf(ANALYTICS_PLACEMENTS)

/** Property rules per event. Keys must match `AnalyticsEventMap` exactly. */
export const ANALYTICS_EVENT_SCHEMA: {
  readonly [N in AnalyticsEventName]: { readonly [K in keyof AnalyticsEventMap[N]]-?: Rule }
} = {
  section_view: { section, profile },
  project_open: { project_id: id, profile },
  project_demo_click: { project_id: id },
  project_github_click: { project_id: id },
  projects_book_navigate: { direction: oneOf(BOOK_DIRECTIONS), project_id: id },
  story_open: { story_id: id, profile },
  skill_interaction: { skill_id: id, board: id },
  skill_board_switch: { previous_board: id, current_board: id },
  profile_switch: { previous_profile: profile, current_profile: profile },
  resume_download: { profile, language },
  github_click: { placement },
  linkedin_click: { placement },
  contact_click: { method: oneOf(CONTACT_METHODS), placement },
  language_change: { previous_language: language, current_language: language },
  scroll_depth: { percentage: oneOf(SCROLL_DEPTH_MILESTONES) },
  engaged_visit: { profile },
}

export function isAnalyticsEventName(name: unknown): name is AnalyticsEventName {
  return typeof name === 'string' && Object.hasOwn(ANALYTICS_EVENT_SCHEMA, name)
}

export type AnalyticsValidation = { ok: true } | { ok: false; problem: string }

/**
 * Checks a payload against the catalog: known event, every declared property
 * present and valid, and nothing else.
 */
export function validateAnalyticsEvent(name: unknown, props: unknown): AnalyticsValidation {
  if (!isAnalyticsEventName(name)) return { ok: false, problem: `unknown event "${String(name)}"` }
  if (typeof props !== 'object' || props === null || Array.isArray(props)) {
    return { ok: false, problem: `${name}: properties must be an object` }
  }
  const rules = ANALYTICS_EVENT_SCHEMA[name] as Record<string, Rule>
  const record = props as Record<string, unknown>
  for (const key of Object.keys(record)) {
    if (!Object.hasOwn(rules, key)) return { ok: false, problem: `${name}: unexpected property "${key}"` }
  }
  for (const [key, rule] of Object.entries(rules)) {
    if (!rule(record[key])) return { ok: false, problem: `${name}: invalid "${key}"` }
  }
  return { ok: true }
}

/** Properties filled from the page context (active profile, document language). */
export type AnalyticsContext = { profile: AnalyticsProfile; language: AnalyticsLanguage }
export type AnalyticsContextKey = keyof AnalyticsContext

/** What callers pass: the event's properties minus those the context supplies. */
export type AnalyticsCallerProps<N extends AnalyticsEventName> = Omit<
  AnalyticsEventMap[N],
  AnalyticsContextKey & keyof AnalyticsEventMap[N]
> &
  Partial<Pick<AnalyticsEventMap[N], AnalyticsContextKey & keyof AnalyticsEventMap[N]>>

/** Adds context values for the context properties this event declares (caller values win). */
export function withAnalyticsContext<N extends AnalyticsEventName>(
  name: N,
  props: AnalyticsCallerProps<N>,
  context: AnalyticsContext,
): AnalyticsEventMap[N] {
  // Unknown names get no context; validation rejects them afterwards.
  const rules = (ANALYTICS_EVENT_SCHEMA[name] ?? {}) as Record<string, Rule>
  const filled: Record<string, unknown> = {}
  for (const key of Object.keys(context) as AnalyticsContextKey[]) {
    if (Object.hasOwn(rules, key)) filled[key] = context[key]
  }
  return { ...filled, ...props } as AnalyticsEventMap[N]
}
