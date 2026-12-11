import { IntroAnimation } from '../features/intro'
import { AboutSection } from '../features/about'
import { ContactSection } from '../features/contact'
import { ExperienceSection } from '../features/experience'
import { ProjectsSection } from '../features/projects'
import { SkillsSection } from '../features/skills'
import { TrailingCursor } from '../features/intro/components/TrailingCursor/TrailingCursor'
import { PortfolioNav } from './portfolio'
import './portfolio.css'

export function PortfolioApp() {
  return (
    <>
      <IntroAnimation />
      <PortfolioNav />
      <main className="portfolio-main" id="main-content">
        <AboutSection />
        {/*
          Scene stack: Skills → Experience → Projects share one wrapper so the
          About reveal can offset them together and each scene can overlap the
          previous one in flow. Contact underlaps the Projects exit.
        */}
        <div className="portfolio-scene-stack">
          <SkillsSection />
          <ExperienceSection />
          <ProjectsSection />
        </div>
        <ContactSection />
      </main>
      <TrailingCursor />
    </>
  )
}
