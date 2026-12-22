import { useEffect, useId, useRef, useState } from 'react'
import logoOnDarkBg from '../../../assets/rc-logo-white.svg'
import logoOnLightBg from '../../../assets/rc-logo-dark.svg'
import {
  EXPERIENCE_CV_PDF_URL,
  isExperienceCvPdfConfigured,
} from '../../../features/experience/model/experienceConfig'
import {
  commonContent,
  contactContent,
  formatContent,
  navigationContent,
} from '../../../content'
import type { AnalyticsPlacement } from '../../../shared/analytics/analyticsEvents'
import { chromeLogoSrc, useTheme } from '../../../shared/theme'
import { ThemeToggle } from '../../../shared/ui/ThemeToggle/ThemeToggle'
import { analytics } from '../../analytics/portfolioAnalytics'
import { useSectionViewAnalytics } from '../../analytics/useSectionViewAnalytics'
import { usePortfolioNavigation } from '../hooks/usePortfolioNavigation'
import { navigatePortfolioSection } from '../lib/navigatePortfolioSection'
import {
  findPortfolioSection,
  formatPortfolioSectionLabel,
  PORTFOLIO_CURRENT_SECTION,
  PORTFOLIO_NAV_SECTIONS,
  PORTFOLIO_RAIL_SECTIONS,
  type PortfolioSectionId,
} from '../lib/portfolioSections'
import type { PortfolioMarkerSectionId } from '../lib/portfolioSectionProgress'
import { PortfolioActiveSectionMarker } from './PortfolioActiveSectionMarker'
import '../styles/portfolio-chrome.css'

const BRAND_ALT = commonContent.brand.monogram

function railMarkerSectionId(
  activeSection: PortfolioSectionId,
): PortfolioMarkerSectionId {
  return activeSection === 'intro' || activeSection === 'about'
    ? 'expertise'
    : activeSection
}

/**
 * External resume (the active profile's configured HTTPS URL). Callers render
 * it only when a URL exists, so an unconfigured profile simply has no Resume.
 */
/** Reported on click, never awaited: the new tab opens exactly as before. */
function trackResumeOpen() {
  analytics.track('resume_download', {})
}

function ResumeControl({ className }: { className?: string }) {
  return (
    <a
      className={className}
      href={EXPERIENCE_CV_PDF_URL}
      target="_blank"
      rel="noopener noreferrer"
      onClick={trackResumeOpen}
      onAuxClick={(event) => {
        if (event.button === 1) trackResumeOpen()
      }}
      aria-label={formatContent(contactContent.links.externalLabel, {
        label: navigationContent.links.resume,
      })}
    >
      {navigationContent.links.resume}
    </a>
  )
}

export function PortfolioNav() {
  const { theme } = useTheme()
  const { mode, activeSection, surface } = usePortfolioNavigation()
  useSectionViewAnalytics(activeSection)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()
  const menuRef = useRef<HTMLDivElement>(null)
  const menuButtonRef = useRef<HTMLButtonElement>(null)

  const logoSrc = chromeLogoSrc(theme, surface, {
    onDarkBg: logoOnDarkBg,
    onLightBg: logoOnLightBg,
  })

  const resumeConfigured = isExperienceCvPdfConfigured(EXPERIENCE_CV_PDF_URL)
  const activeEntry = findPortfolioSection(
    activeSection === 'intro' ? 'about' : activeSection,
  )
  const fallbackEntry = activeEntry ?? PORTFOLIO_CURRENT_SECTION
  const activeLabel = formatPortfolioSectionLabel(
    fallbackEntry.number,
    fallbackEntry.title,
  )

  // Close menu when leaving compact mode without leaving stale open state.
  const [menuMode, setMenuMode] = useState(mode)
  if (menuMode !== mode) {
    setMenuMode(mode)
    if (mode !== 'compact' && menuOpen) setMenuOpen(false)
  }

  const menuVisible = mode === 'compact' && menuOpen
  const railActive = mode === 'rail'
  /**
   * Desktop keeps both layouts mounted and crossfades them (CSS on data-mode):
   * the hidden one is inert, so controls are never duplicated for focus / AT.
   */
  const desktopChrome = mode === 'standard' || railActive

  // The rail marker keeps its last section while fading out to About chrome.
  const [railSection, setRailSection] = useState<PortfolioMarkerSectionId>(() =>
    railMarkerSectionId(activeSection),
  )
  /**
   * Desktop Contact keeps the horizontal top bar (logo, Resume, theme) but its
   * section marker docks in the lower-left rail like every rail section: the
   * rail stays mounted in a marker-only state, so 04 / Projects → 05 / Contact
   * advances in place instead of swapping layouts.
   */
  const railMarkerOnly = mode === 'standard' && activeSection === 'contact'
  const railMarkerVisible = railActive || railMarkerOnly
  if (railMarkerVisible && railMarkerSectionId(activeSection) !== railSection) {
    setRailSection(railMarkerSectionId(activeSection))
  }
  /** Post-About sections on mobile — minimal header; section menu still available. */
  const railCompact =
    mode === 'compact' && PORTFOLIO_RAIL_SECTIONS.has(activeSection)
  const showCompactMenu = mode === 'compact'
  const showInlineLinks = desktopChrome
  const showContactLink = activeSection !== 'contact'
  /** Easy Contact access on immersive mobile without crowding Resume inline. */
  const showMobileContactShortcut = railCompact && showContactLink

  useEffect(() => {
    if (!menuVisible) return

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        menuButtonRef.current?.focus()
      }
    }

    const onPointerDown = (event: MouseEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (menuRef.current?.contains(target)) return
      if (menuButtonRef.current?.contains(target)) return
      setMenuOpen(false)
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('pointerdown', onPointerDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('pointerdown', onPointerDown)
    }
  }, [menuVisible])

  const goTo = (id: (typeof PORTFOLIO_NAV_SECTIONS)[number]['id']) => {
    setMenuOpen(false)
    navigatePortfolioSection(id)
  }

  const goToContact = (placement: AnalyticsPlacement) => {
    analytics.track('contact_click', { method: 'section_link', placement })
    goTo('contact')
  }

  return (
    <header
      className="portfolio-chrome"
      data-mode={mode}
      data-surface={surface}
      data-active-section={activeSection}
      aria-hidden={mode === 'intro' ? true : undefined}
    >
      {/* Top bar: full horizontal chrome on About; theme-only strip under the rail. */}
      <nav
        className={[
          'portfolio-nav',
          railActive ? 'portfolio-nav--theme-only' : '',
        ]
          .filter(Boolean)
          .join(' ')}
        aria-label={navigationContent.landmarks.primary}
      >
        <a
          className="portfolio-nav__brand"
          href="#about-heading"
          inert={railActive}
          onClick={(event) => {
            event.preventDefault()
            goTo('about')
          }}
        >
          <span className="portfolio-nav__logo-wrap">
            <img
              className="portfolio-nav__logo"
              src={logoSrc}
              width={40}
              height={40}
              alt={BRAND_ALT}
            />
          </span>
          <span className="portfolio-nav__rule" aria-hidden />
        </a>

        {showCompactMenu && activeSection !== 'about' ? (
          <p className="portfolio-nav__section" aria-live="polite">
            {activeLabel}
          </p>
        ) : null}

        <div className="portfolio-nav__end">
          {showInlineLinks ? (
            <ul className="portfolio-nav__links" inert={railActive}>
              {resumeConfigured ? (
                <li>
                  <ResumeControl />
                </li>
              ) : null}
              {/*
                * Contact link collapses away while Contact is the active
                * section (it would point at itself) and returns elsewhere —
                * animated width, so Resume glides instead of jumping.
                */}
              <li
                className="portfolio-nav__link-item portfolio-nav__link-item--collapsible"
                data-collapsed={showContactLink ? undefined : 'true'}
                aria-hidden={showContactLink ? undefined : true}
                inert={!showContactLink}
              >
                <a
                  href="#contact"
                  onClick={(event) => {
                    event.preventDefault()
                    goToContact('nav')
                  }}
                >
                  {navigationContent.links.contact}
                </a>
              </li>
            </ul>
          ) : null}

          {showMobileContactShortcut ? (
            <a
              className="portfolio-nav__mobile-contact"
              href="#contact"
              onClick={(event) => {
                event.preventDefault()
                goToContact('nav_mobile_shortcut')
              }}
            >
              {navigationContent.links.contact}
            </a>
          ) : null}

          {showCompactMenu ? (
            <div className="portfolio-nav__menu" ref={menuRef}>
              <button
                ref={menuButtonRef}
                type="button"
                className="portfolio-nav__menu-toggle"
                aria-expanded={menuVisible}
                aria-controls={menuId}
                aria-haspopup="true"
                aria-label={
                  menuVisible
                    ? navigationContent.menu.closeLabel
                    : navigationContent.menu.openLabel
                }
                onClick={() => setMenuOpen((open) => !open)}
              >
                <span aria-hidden>
                  {menuVisible ? commonContent.actions.close : navigationContent.menu.toggle}
                </span>
              </button>
              {menuVisible ? (
                <ul id={menuId} className="portfolio-nav__menu-list" role="list">
                  {PORTFOLIO_NAV_SECTIONS.map((section) => (
                    <li key={section.id}>
                      <a
                        href={`#${section.targetId}`}
                        aria-current={
                          activeSection === section.id ? 'page' : undefined
                        }
                        onClick={(event) => {
                          event.preventDefault()
                          if (section.id === 'contact') goToContact('nav_menu')
                          else goTo(section.id)
                        }}
                      >
                        {formatPortfolioSectionLabel(
                          section.number,
                          section.title,
                        )}
                      </a>
                    </li>
                  ))}
                  {resumeConfigured ? (
                    <li>
                      <ResumeControl />
                    </li>
                  ) : null}
                </ul>
              ) : null}
            </div>
          ) : null}

          {/* Theme toggle stays top-right on rail sections; not in the rail. */}
          <ThemeToggle />
        </div>
      </nav>

      {desktopChrome ? (
        <nav
          className="portfolio-nav-rail"
          aria-label={navigationContent.landmarks.rail}
          data-visible={railActive ? 'true' : railMarkerOnly ? 'marker' : 'false'}
          inert={!railActive}
        >
          <a
            className="portfolio-nav-rail__brand"
            href="#about-heading"
            onClick={(event) => {
              event.preventDefault()
              goTo('about')
            }}
          >
            <img
              className="portfolio-nav-rail__logo"
              src={logoSrc}
              width={36}
              height={36}
              alt={BRAND_ALT}
            />
          </a>

          <div className="portfolio-nav-rail__spine" aria-hidden />

          <ul className="portfolio-nav-rail__links">
            <li>
              <a
                className="portfolio-nav-rail__link"
                href="#contact"
                onClick={(event) => {
                  event.preventDefault()
                  goToContact('nav_rail')
                }}
              >
                {navigationContent.links.contact}
              </a>
            </li>
            {resumeConfigured ? (
              <li>
                <ResumeControl className="portfolio-nav-rail__link" />
              </li>
            ) : null}
          </ul>

          <div className="portfolio-nav-rail__active">
            <PortfolioActiveSectionMarker
              sectionId={railSection}
              orientation="vertical"
            />
          </div>
        </nav>
      ) : null}
    </header>
  )
}
