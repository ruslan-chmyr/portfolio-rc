import { experienceContent } from '../../../content'
import { activeProfile } from '../../../content/profile/activeProfile'

/**
 * Experience timeline copy and CV call-to-action configuration.
 *
 * Career entries (facts in src/content/en/experience.json, summaries in the
 * active profile's experience.json) are reverse-chronological. The current employer is published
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
 * Public PDF for the chrome Resume link, from the active profile's `resume`
 * (published at a stable path by the profile plugin). Empty while the
 * profile has no resume, which shows "Resume coming soon".
 */
export const EXPERIENCE_CV_PDF_URL: string = activeProfile.resumeUrl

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
