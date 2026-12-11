import { forwardRef } from 'react'
import { commonContent, formatContent, storiesContent } from '../../../../content'
import { getSkill } from '../../model/skillsConfig'
import {
  storyCategoryLabel,
  type EngineeringStory,
} from '../../model/storiesConfig'

const SECTION_TITLES = storiesContent.detail.sections

type StoryExpandedCardProps = {
  story: EngineeringStory
  indexLabel: string
  contentVisible: boolean
  onClose: () => void
}

function StorySection({ title, body }: { title: string; body?: string }) {
  if (!body?.trim()) return null
  return (
    <section className="skills-story-expanded__section">
      <h4 className="skills-story-expanded__section-title">{title}</h4>
      <p className="skills-story-expanded__section-body">{body}</p>
    </section>
  )
}

export const StoryExpandedCard = forwardRef<HTMLElement, StoryExpandedCardProps>(
  function StoryExpandedCard(
    { story, indexLabel, contentVisible, onClose },
    ref,
  ) {
    const categoryLabel = storyCategoryLabel(story.category)
    const related = story.relatedSkillIds
      .map((id) => getSkill(id, story.category))
      .filter((skill): skill is NonNullable<typeof skill> => Boolean(skill))

    return (
      <article
        ref={ref}
        className="skills-story-expanded"
        style={{ backgroundImage: `url("${story.cover}")` }}
        aria-labelledby="skills-story-expanded-title"
      >
        <div className="skills-story-expanded__scrim" aria-hidden />
        <header className="skills-story-expanded__top">
          <p className="skills-story-expanded__eyebrow">
            {formatContent(storiesContent.card.eyebrow, {
              index: indexLabel,
              category: categoryLabel,
            })}
          </p>
          <button
            type="button"
            className="skills-story-expanded__close"
            onClick={onClose}
          >
            {commonContent.actions.close}
          </button>
        </header>

        <div
          className={[
            'skills-story-expanded__content',
            contentVisible ? 'skills-story-expanded__content--visible' : '',
          ]
            .filter(Boolean)
            .join(' ')}
        >
          <div className="skills-story-expanded__main">
            <h3
              id="skills-story-expanded-title"
              className="skills-story-expanded__title"
            >
              {story.title}
            </h3>
            <p className="skills-story-expanded__subtitle">{story.subtitle}</p>

            <div className="skills-story-expanded__body">
              <StorySection title={SECTION_TITLES.challenge} body={story.challenge} />
              <StorySection title={SECTION_TITLES.approach} body={story.approach} />
              <StorySection
                title={SECTION_TITLES.outcome}
                body={story.outcome}
              />
            </div>
          </div>

          {related.length > 0 ? (
            <footer className="skills-story-expanded__related">
              <h4 className="skills-story-expanded__section-title">
                {storiesContent.detail.relatedSkills}
              </h4>
              <ul className="skills-story-expanded__skills">
                {related.map((skill) => (
                  <li key={skill.id}>{skill.name}</li>
                ))}
              </ul>
            </footer>
          ) : null}
        </div>
      </article>
    )
  },
)
