import { describe, expect, it } from 'vitest'
import { readUtmParameters, sanitizeReferrer, sanitizeTrackedUrl } from './sanitizeUrl'

describe('UTM parameters', () => {
  it('keeps the five standard parameters in canonical order', () => {
    const search =
      '?utm_term=frontend&utm_content=cv_pdf&utm_campaign=job_search_2026&utm_medium=profile&utm_source=linkedin'
    expect(readUtmParameters(search)).toEqual({
      utm_source: 'linkedin',
      utm_medium: 'profile',
      utm_campaign: 'job_search_2026',
      utm_content: 'cv_pdf',
      utm_term: 'frontend',
    })
  })

  it('drops values that could carry personal data or markup', () => {
    expect(
      readUtmParameters('?utm_source=jane.doe@example.com&utm_campaign=%3Cscript%3E&utm_medium=a/b&utm_term=' + 'x'.repeat(101)),
    ).toEqual({})
  })
})

describe('sanitizeTrackedUrl', () => {
  it('keeps path and UTM parameters, removes everything else and the hash', () => {
    expect(
      sanitizeTrackedUrl('https://site.test/?perf&token=secret&utm_source=djinni&utm_medium=job_board#contact'),
    ).toBe('https://site.test/?utm_source=djinni&utm_medium=job_board')
  })

  it('handles paths (Umami may send path + search)', () => {
    expect(sanitizeTrackedUrl('/?fluidDebug=1&utm_campaign=outreach')).toBe('/?utm_campaign=outreach')
    expect(sanitizeTrackedUrl('/')).toBe('/')
  })

  it('removes email-like values even under UTM names', () => {
    expect(sanitizeTrackedUrl('/?utm_content=recruiter@example.com')).toBe('/')
  })
})

describe('sanitizeReferrer', () => {
  it('keeps origin and path only', () => {
    expect(sanitizeReferrer('https://www.linkedin.com/in/someone/?trk=abc#x')).toBe(
      'https://www.linkedin.com/in/someone/',
    )
  })

  it('drops empty, invalid and non-http referrers', () => {
    expect(sanitizeReferrer('')).toBe('')
    expect(sanitizeReferrer('not a url')).toBe('')
    expect(sanitizeReferrer('android-app://com.slack')).toBe('')
  })
})
