import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { projectCaseStudies } from '../../../content'
import {
  PROJECT_BOOK_ENTRIES,
  PROJECT_IDS,
  getProjectBookEntries,
  toProjectBookEntry,
} from './projectBookData'

const PUBLIC_DIR = resolve(__dirname, '../../../../public')

describe('projectBookData', () => {
  it('contains exactly the five commercial case studies in book order', () => {
    expect(PROJECT_BOOK_ENTRIES.map((entry) => entry.id)).toEqual([
      'angelbe',
      'revealio',
      'alty',
      'gamification-widgets',
      'igaming-backoffice',
    ])
    expect(PROJECT_BOOK_ENTRIES.map((entry) => entry.title)).toEqual([
      'Angelbe',
      'Revealio',
      'ALTY',
      'Gamification Widgets',
      'Enterprise iGaming Back Office',
    ])
  })

  it('numbers spreads and records the project count', () => {
    expect(PROJECT_BOOK_ENTRIES.map((entry) => entry.number)).toEqual([
      '01',
      '02',
      '03',
      '04',
      '05',
    ])
    for (const entry of PROJECT_BOOK_ENTRIES) expect(entry.total).toBe('05')
  })

  it('maps every field from the typed case-study content', () => {
    for (const id of PROJECT_IDS) {
      const study = projectCaseStudies[id]
      const entry = PROJECT_BOOK_ENTRIES.find((item) => item.id === id)!
      expect(entry.title).toBe(study.title)
      expect(entry.subtitle).toBe(study.subtitle)
      expect(entry.category).toBe(study.category)
      expect(entry.overview).toBe(study.overview)
      expect(entry.role).toBe(study.role)
      expect(entry.challenge).toBe(study.challenge)
      expect(entry.contributions).toEqual(study.contributions)
      expect(entry.technologies).toEqual(study.technologies)
      expect(entry.confidentiality).toBe(study.confidentiality)
    }
  })

  it('keeps case studies concise enough for a book page', () => {
    for (const entry of PROJECT_BOOK_ENTRIES) {
      expect(entry.contributions.length).toBeGreaterThanOrEqual(3)
      expect(entry.contributions.length).toBeLessThanOrEqual(4)
      expect(entry.technologies.length).toBeGreaterThan(0)
      for (const text of [entry.overview, entry.role, ...entry.contributions]) {
        expect(text.trim().length).toBeGreaterThan(0)
      }
    }
  })

  it('orders images cover-first with alt text, and every file exists', () => {
    for (const entry of PROJECT_BOOK_ENTRIES) {
      expect(entry.images[0]?.role).toBe('cover')
      for (const image of entry.images) {
        expect(image.alt.trim().length).toBeGreaterThan(20)
        expect(image.src).toMatch(/^\/images\/.+\.webp$/)
        expect(existsSync(resolve(PUBLIC_DIR, `.${image.src}`))).toBe(true)
      }
    }
  })

  it('marks the NDA projects as confidential', () => {
    const confidential = PROJECT_BOOK_ENTRIES.filter((entry) => entry.confidentiality)
    expect(confidential.map((entry) => entry.id)).toEqual([
      'gamification-widgets',
      'igaming-backoffice',
    ])
  })

  it('does not publish unverified external links', () => {
    for (const entry of PROJECT_BOOK_ENTRIES) expect(entry.links).toBeUndefined()
  })

  it('builds entries for a subset in the given order', () => {
    const entries = getProjectBookEntries(['alty', 'angelbe'])
    expect(entries.map((entry) => [entry.id, entry.number, entry.total])).toEqual([
      ['alty', '01', '02'],
      ['angelbe', '02', '02'],
    ])
    expect(toProjectBookEntry('revealio', 2, 5).number).toBe('03')
  })
})
