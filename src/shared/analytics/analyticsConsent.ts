import type { AnalyticsConsentMode } from './analyticsConfig'

/**
 * The visitor's analytics choice. Stored in localStorage as a strictly
 * necessary preference (no identifier, no tracking data). Browser privacy
 * signals (Global Privacy Control, Do Not Track) always win over the stored
 * choice and the consent mode.
 */
export const ANALYTICS_CONSENT_STORAGE_KEY = 'portfolio-analytics-consent'

export type StoredConsent = 'granted' | 'denied' | 'unset'

export type ConsentStatus = {
  /** True when analytics may load and send. */
  allowed: boolean
  choice: StoredConsent
  /** The browser asks not to be tracked (GPC or DNT); the choice is not offered. */
  browserOptOut: boolean
}

type NavigatorSignals = Pick<Navigator, 'doNotTrack'> & { globalPrivacyControl?: boolean }

export function hasBrowserOptOut(
  nav: NavigatorSignals | undefined,
  win?: { doNotTrack?: string | null },
): boolean {
  if (!nav) return false
  if (nav.globalPrivacyControl === true) return true
  const dnt = nav.doNotTrack ?? win?.doNotTrack
  return dnt === '1' || dnt === 'yes'
}

export function readStoredConsent(storage: Storage | null | undefined): StoredConsent {
  try {
    const value = storage?.getItem(ANALYTICS_CONSENT_STORAGE_KEY)
    return value === 'granted' || value === 'denied' ? value : 'unset'
  } catch {
    return 'unset'
  }
}

export function writeStoredConsent(storage: Storage | null | undefined, value: 'granted' | 'denied'): void {
  try {
    storage?.setItem(ANALYTICS_CONSENT_STORAGE_KEY, value)
  } catch {
    // Private mode / disabled storage: the choice applies to this page only.
  }
}

export function resolveConsentStatus(args: {
  mode: AnalyticsConsentMode
  choice: StoredConsent
  browserOptOut: boolean
}): ConsentStatus {
  const { mode, choice, browserOptOut } = args
  const allowed =
    !browserOptOut && (choice === 'granted' || (choice === 'unset' && mode === 'opt-out'))
  return { allowed, choice, browserOptOut }
}
