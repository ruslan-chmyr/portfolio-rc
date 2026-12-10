import {
  findPortfolioSection,
  formatPortfolioSectionLabel,
} from '../../../app/portfolio/lib/portfolioSections'
import { contactContent } from '../../../content'

const CONTACT_SECTION = findPortfolioSection('contact')!

/** Display order of social links; labels and URLs live in content. */
export const CONTACT_SOCIAL_IDS = ['github', 'linkedin', 'telegram'] as const

export type ContactSocialId = (typeof CONTACT_SOCIAL_IDS)[number]

export type ContactSocial = {
  id: ContactSocialId
  label: string
  href: string
}

/**
 * Contact section copy and verified public destinations.
 */
export const CONTACT_CONFIG = {
  sectionLabel: formatPortfolioSectionLabel(
    CONTACT_SECTION.number,
    CONTACT_SECTION.title,
  ),
  availability: contactContent.availability,
  headingLineOne: contactContent.heading.lineOne,
  headingLineTwo: contactContent.heading.lineTwo,
  description: contactContent.description,
  email: contactContent.email,
  formTitle: contactContent.form.title,
  formLede: contactContent.form.lede,
  privacyNote: contactContent.form.privacyNote,
  successMessage: contactContent.form.status.success,
  errorMessage: contactContent.form.status.error,
  unavailableMessage: contactContent.form.status.unavailable,
  socials: CONTACT_SOCIAL_IDS.map(
    (id): ContactSocial => ({ id, ...contactContent.socials[id] }),
  ),
} as const

/** Max lengths enforced client + server. */
export const CONTACT_FIELD_LIMITS = {
  name: 120,
  email: 254,
  message: 4000,
} as const
