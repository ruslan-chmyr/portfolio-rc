import type { RefObject } from 'react'
import { aboutContent } from '../../../content'
import { AboutPortrait } from './AboutPortrait'

type AboutContentProps = {
  contentRef: RefObject<HTMLElement | null>
}

export function AboutContent({ contentRef }: AboutContentProps) {
  return (
    <article ref={contentRef as RefObject<HTMLElement>} className="about-content">
      <div className="about-content__profile about-content__reveal">
        <AboutPortrait />
        <div className="about-content__copy">
          <h1 id="about-heading" className="about-content__name">
            {aboutContent.greeting.text}{' '}
            <span className="about-content__wave" aria-hidden>
              {aboutContent.greeting.emoji}
            </span>
          </h1>
          <p className="about-content__intro">{aboutContent.intro.lead}</p>
          <p className="about-content__intro about-content__intro--detail">
            {aboutContent.intro.detail}
          </p>
          <p className="about-content__expertise about-content__expertise--primary">
            {aboutContent.expertise.primary}
          </p>
          <p className="about-content__expertise about-content__expertise--secondary">
            {aboutContent.expertise.secondary}
          </p>
        </div>
      </div>
    </article>
  )
}
