import { useState } from 'react'
import githubIcon from '../assets/github.svg'
import linkedinIcon from '../assets/linkedin.svg'
import telegramIcon from '../assets/telegram.svg'
import { analytics } from '../../../app/analytics/portfolioAnalytics'
import { contactContent, formatContent } from '../../../content'
import { CONTACT_CONFIG, type ContactSocialId } from '../model/contactConfig'

const LINKS_COPY = contactContent.links

const SOCIAL_ICONS: Record<ContactSocialId, string> = {
  github: githubIcon,
  linkedin: linkedinIcon,
  telegram: telegramIcon,
}

function EmailIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4 6h16v12H4V6Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="m4 7 8 6 8-6"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ExternalIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M7 17 17 7M10 7h7v7"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

/** Outbound clicks are reported synchronously and never delay navigation. */
function trackSocialClick(id: ContactSocialId) {
  const placement = 'contact_section'
  if (id === 'github') analytics.track('github_click', { placement })
  else if (id === 'linkedin') analytics.track('linkedin_click', { placement })
  else analytics.track('contact_click', { method: 'telegram', placement })
}

async function copyText(value: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value)
      return true
    }
  } catch {
    // fall through
  }

  try {
    const input = document.createElement('textarea')
    input.value = value
    input.setAttribute('readonly', '')
    input.style.position = 'fixed'
    input.style.opacity = '0'
    document.body.append(input)
    input.select()
    const ok = document.execCommand('copy')
    input.remove()
    return ok
  } catch {
    return false
  }
}

export function ContactLinks() {
  const [copied, setCopied] = useState(false)

  const onCopy = async () => {
    const ok = await copyText(CONTACT_CONFIG.email)
    if (!ok) return
    analytics.track('contact_click', { method: 'email_copy', placement: 'contact_section' })
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="contact-links" data-contact-links>
      <div className="contact-links__email-row">
        <span className="contact-links__email-icon" aria-hidden="true">
          <EmailIcon />
        </span>
        <a
          className="contact-links__email"
          href={`mailto:${CONTACT_CONFIG.email}`}
          onClick={() =>
            analytics.track('contact_click', { method: 'email', placement: 'contact_section' })
          }
        >
          {CONTACT_CONFIG.email}
        </a>
        <button
          type="button"
          className="contact-links__copy"
          onClick={() => {
            void onCopy()
          }}
          aria-label={copied ? LINKS_COPY.copiedLabel : LINKS_COPY.copyLabel}
        >
          {copied ? LINKS_COPY.copied : LINKS_COPY.copy}
        </button>
      </div>
      <p className="visually-hidden" aria-live="polite">
        {copied ? LINKS_COPY.copiedAnnouncement : ''}
      </p>

      <ul className="contact-links__socials">
        {CONTACT_CONFIG.socials.map((social) => (
          <li key={social.id}>
            <a
              className="contact-links__social"
              href={social.href}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackSocialClick(social.id)}
              onAuxClick={(event) => {
                if (event.button === 1) trackSocialClick(social.id)
              }}
              aria-label={formatContent(LINKS_COPY.externalLabel, {
                label: social.label,
              })}
            >
              <img
                className="contact-links__social-icon"
                src={SOCIAL_ICONS[social.id]}
                alt=""
                width={18}
                height={18}
                data-social={social.id}
                decoding="async"
              />
              <span>{social.label}</span>
              <ExternalIcon />
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}
