import { storiesContent } from '../../../content'
import {
  STORY_CATALOG,
  type EngineeringStory,
  type EngineeringStoryId,
} from './storyCatalog'

export { STORY_CATALOG, type EngineeringStory, type EngineeringStoryId }

/** Display label for highlight cards / expanded detail. */
export function storyCategoryLabel(
  category: EngineeringStory['category'],
): string {
  return storiesContent.categoryLabels[category] ?? ''
}

/** The active profile's stories (those it has copy for), in catalog order. */
export const engineeringStories: EngineeringStory[] = STORY_CATALOG.flatMap((story) => {
  const copy = storiesContent.items[story.id]
  return copy ? [{ ...story, ...copy }] : []
})

export function getEngineeringStory(id: string | null | undefined): EngineeringStory | null {
  if (!id) return null
  return engineeringStories.find((story) => story.id === id) ?? null
}

export function getStoryCarouselItems() {
  return engineeringStories.map((story) => ({
    id: story.id,
    src: story.cover,
    alt: `${story.title}. ${story.subtitle}`,
    title: story.title,
    subtitle: story.subtitle,
  }))
}
