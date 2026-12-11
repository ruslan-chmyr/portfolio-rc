import { describe, expect, it } from 'vitest'
import { activeProfile } from '../../../content/profile/activeProfile'
import { SKILL_BOARD_CATEGORIES, getSkillsForBoard } from './skillsConfig'
import {
  engineeringStories,
  getEngineeringStory,
  getStoryCarouselItems,
  storyCategoryLabel,
} from './storiesConfig'

describe('engineeringStories', () => {
  it('provides the profile highlights, in catalog order, with replaceable covers', () => {
    const frontendStories = [
      'architecture-reusability',
      'performance-engineering',
      'configurable-systems',
      'reliable-ai-automation',
    ]
    expect(engineeringStories.map((story) => story.id)).toEqual(
      activeProfile.id === 'fullstack'
        ? [
            ...frontendStories.slice(0, 3),
            'api-application-architecture',
            'data-modeling-persistence',
            frontendStories[3],
          ]
        : frontendStories,
    )
    for (const story of engineeringStories) {
      expect(story.id).toBeTruthy()
      expect(story.title).toBeTruthy()
      expect(story.cover.startsWith('data:image/svg+xml')).toBe(true)
      // Covers stay abstract — full titles live in the panel hierarchy.
      expect(decodeURIComponent(story.cover)).not.toContain(story.title)
      expect(SKILL_BOARD_CATEGORIES).toContain(story.category)
      expect(story.relatedSkillIds.length).toBeGreaterThan(0)
    }
  })

  it('references only existing skill catalog ids', () => {
    for (const story of engineeringStories) {
      for (const skillId of story.relatedSkillIds) {
        // Related keys must exist on the board the story flips to.
        expect(getSkillsForBoard(story.category).map((skill) => skill.id)).toContain(skillId)
      }
    }
  })

  it('omits empty narrative fields rather than inventing filler', () => {
    for (const story of engineeringStories) {
      if (story.challenge !== undefined) expect(story.challenge.trim()).not.toBe('')
      if (story.approach !== undefined) expect(story.approach.trim()).not.toBe('')
      if (story.outcome !== undefined) expect(story.outcome.trim()).not.toBe('')
    }
  })

  it('maps carousel items from the central catalog', () => {
    const items = getStoryCarouselItems()
    expect(items).toHaveLength(engineeringStories.length)
    expect(getEngineeringStory('performance-engineering')?.title).toMatch(
      /Performance/,
    )
    expect(getEngineeringStory('architecture-reusability')?.title).toMatch(
      /Architecture/,
    )
    expect(getEngineeringStory('missing')).toBeNull()
  })

  it('labels FE highlights as Frontend for display', () => {
    expect(storyCategoryLabel('fe')).toBe('Frontend')
    expect(storyCategoryLabel('ai')).toBe('AI')
    expect(storyCategoryLabel('be')).toBe(activeProfile.id === 'fullstack' ? 'Backend' : '')
  })
})
