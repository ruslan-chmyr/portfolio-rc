import { experienceContent } from '../../../content'

/**
 * Experience timeline copy and CV call-to-action configuration.
 *
 * Career entries (copy in src/content/en/experience.json) are reverse-chronological. The current employer is published
 * only as a confidential public-facing label — never expose the private
 * company name in this feature.
 */
export type ExperienceEntry = {
  id: string
  /** Display year for the sticky/year indicator (derived from the period). */
  year: string
  /** Machine-readable start for <time dateTime>, e.g. 2026-03. */
  dateTime: string
  period: string
  role: string
  organization: string
  summary: string
  tags?: readonly string[]
}

export const EXPERIENCE_ENTRIES: readonly ExperienceEntry[] =
  experienceContent.entries

/**
 * Public PDF for the chrome Resume link.
 * Leave empty until a hosted PDF path is available.
 * Do not point this at an editable Google Docs URL.
 */
export const EXPERIENCE_CV_PDF_URL = '' as const

export function getExperienceYears(
  entries: readonly ExperienceEntry[] = EXPERIENCE_ENTRIES,
): readonly string[] {
  return entries.map((entry) => entry.year)
}

export function isExperienceCvPdfConfigured(
  url: string = EXPERIENCE_CV_PDF_URL,
): boolean {
  return url.trim().length > 0
}
