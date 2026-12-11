import { describe, expect, it } from 'vitest'
import { portfolioSectionProgressRatio } from './portfolioSectionProgress'

describe('portfolioSectionProgressRatio', () => {
  it('increases along the registry order', () => {
    const about = portfolioSectionProgressRatio('about')
    const expertise = portfolioSectionProgressRatio('expertise')
    const projects = portfolioSectionProgressRatio('projects')
    const experience = portfolioSectionProgressRatio('experience')
    const contact = portfolioSectionProgressRatio('contact')

    expect(about).toBeLessThan(expertise)
    expect(expertise).toBeLessThan(experience)
    expect(experience).toBeLessThan(projects)
    expect(projects).toBeLessThan(contact)
    expect(contact).toBeLessThanOrEqual(0.95)
  })

  it('spaces the fill evenly along 01 About → 05 Contact', () => {
    expect(portfolioSectionProgressRatio('expertise')).toBeCloseTo(0.38, 2)
    expect(portfolioSectionProgressRatio('experience')).toBeCloseTo(0.56, 2)
    expect(portfolioSectionProgressRatio('projects')).toBeCloseTo(0.74, 2)
  })
})
