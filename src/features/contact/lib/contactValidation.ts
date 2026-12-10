import { contactContent, formatContent } from '../../../content'
import { CONTACT_FIELD_LIMITS } from '../model/contactConfig'

const MESSAGES = contactContent.validation

export type ContactFormValues = {
  name: string
  email: string
  message: string
  /** Honeypot — must stay empty. */
  company?: string
}

export type ContactFieldErrors = Partial<
  Record<'name' | 'email' | 'message' | 'form', string>
>

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function normalizeContactValues(
  values: ContactFormValues,
): ContactFormValues {
  return {
    name: values.name.trim(),
    email: values.email.trim().toLowerCase(),
    message: values.message.trim(),
    company: values.company?.trim() ?? '',
  }
}

export function validateContactForm(
  values: ContactFormValues,
): ContactFieldErrors {
  const next = normalizeContactValues(values)
  const errors: ContactFieldErrors = {}

  if (!next.name) errors.name = MESSAGES.nameRequired
  else if (next.name.length > CONTACT_FIELD_LIMITS.name) {
    errors.name = formatContent(MESSAGES.nameTooLong, {
      max: CONTACT_FIELD_LIMITS.name,
    })
  }

  if (!next.email) errors.email = MESSAGES.emailRequired
  else if (next.email.length > CONTACT_FIELD_LIMITS.email) {
    errors.email = MESSAGES.emailTooLong
  } else if (!EMAIL_PATTERN.test(next.email)) {
    errors.email = MESSAGES.emailInvalid
  }

  if (!next.message) errors.message = MESSAGES.messageRequired
  else if (next.message.length < 10) {
    errors.message = MESSAGES.messageTooShort
  } else if (next.message.length > CONTACT_FIELD_LIMITS.message) {
    errors.message = formatContent(MESSAGES.messageTooLong, {
      max: CONTACT_FIELD_LIMITS.message,
    })
  }

  // Honeypot filled → treat as invalid without revealing the trap.
  if (next.company) {
    errors.form = MESSAGES.rejected
  }

  return errors
}

export function hasContactErrors(errors: ContactFieldErrors): boolean {
  return Object.keys(errors).length > 0
}
