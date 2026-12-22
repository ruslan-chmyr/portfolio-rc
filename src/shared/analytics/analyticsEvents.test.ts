import { describe, expect, it } from 'vitest'
import {
  ANALYTICS_EVENT_SCHEMA,
  validateAnalyticsEvent,
  withAnalyticsContext,
  type AnalyticsEventMap,
} from './analyticsEvents'

const VALID: { [N in keyof AnalyticsEventMap]: AnalyticsEventMap[N] } = {
  section_view: { section: 'skills', profile: 'frontend' },
  project_open: { project_id: 'gamification-widgets', profile: 'fullstack' },
  project_demo_click: { project_id: 'alty' },
  project_github_click: { project_id: 'alty' },
  projects_book_navigate: { direction: 'next', project_id: 'revealio' },
  story_open: { story_id: 'performance-engineering', profile: 'frontend' },
  skill_interaction: { skill_id: 'typescript', board: 'fe' },
  skill_board_switch: { previous_board: 'fe', current_board: 'be' },
  profile_switch: { previous_profile: 'frontend', current_profile: 'fullstack' },
  resume_download: { profile: 'frontend', language: 'en' },
  github_click: { placement: 'contact_section' },
  linkedin_click: { placement: 'contact_section' },
  contact_click: { method: 'email', placement: 'contact_section' },
  language_change: { previous_language: 'en', current_language: 'uk' },
  scroll_depth: { percentage: 75 },
  engaged_visit: { profile: 'frontend' },
}

describe('analytics event catalog', () => {
  it('covers exactly the documented events', () => {
    expect(Object.keys(ANALYTICS_EVENT_SCHEMA).sort()).toEqual(Object.keys(VALID).sort())
  })

  it.each(Object.entries(VALID))('accepts a valid %s payload', (name, props) => {
    expect(validateAnalyticsEvent(name, props)).toEqual({ ok: true })
  })

  it.each([
    ['unknown event', 'page_hover', {}],
    ['non-object props', 'scroll_depth', 'x'],
    ['missing property', 'section_view', { section: 'about' }],
    ['extra property', 'github_click', { placement: 'nav', email: 'a@b.c' }],
    ['unknown section', 'section_view', { section: 'intro', profile: 'frontend' }],
    ['unknown profile', 'engaged_visit', { profile: 'designer' }],
    ['non-milestone depth', 'scroll_depth', { percentage: 33 }],
    ['free-text id', 'project_open', { project_id: 'My Project!', profile: 'frontend' }],
    ['email as id', 'story_open', { story_id: 'someone@example.com', profile: 'frontend' }],
    ['unknown placement', 'linkedin_click', { placement: 'footer' }],
    ['bad language', 'resume_download', { profile: 'frontend', language: 'English' }],
  ])('rejects %s', (_label, name, props) => {
    expect(validateAnalyticsEvent(name, props).ok).toBe(false)
  })

  it('fills only the context properties an event declares', () => {
    const context = { profile: 'fullstack', language: 'en' } as const
    expect(withAnalyticsContext('resume_download', {}, context)).toEqual({ profile: 'fullstack', language: 'en' })
    expect(withAnalyticsContext('section_view', { section: 'about' }, context)).toEqual({
      section: 'about',
      profile: 'fullstack',
    })
    expect(withAnalyticsContext('github_click', { placement: 'nav' }, context)).toEqual({ placement: 'nav' })
  })
})
