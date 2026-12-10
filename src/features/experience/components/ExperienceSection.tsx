import { experienceContent } from '../../../content'
import { EXPERIENCE_ENTRIES } from '../model/experienceConfig'
import { ExperienceTimeline } from './ExperienceTimeline'
import '../styles/experience.css'

export function ExperienceSection() {
  return (
    <section
      id="experience"
      className="experience-section"
      aria-labelledby="experience-heading"
    >
      <div className="experience-section__motion">
        <div className="experience-section__inner">
          <ExperienceTimeline
            entries={EXPERIENCE_ENTRIES}
            intro={
              <header className="experience-section__header">
                <h2 id="experience-heading" className="experience-section__title">
                  {experienceContent.heading.title}
                </h2>
                <p className="experience-section__lede">
                  {experienceContent.heading.lede}
                </p>
              </header>
            }
          />
        </div>
      </div>
    </section>
  )
}
