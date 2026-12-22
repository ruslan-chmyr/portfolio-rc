import type { AnalyticsService } from '../../../shared/analytics/createAnalytics'

/** What the footer privacy dialog shows. */
export type PrivacyView = 'inactive' | 'browser-opt-out' | 'on' | 'off'

export function resolvePrivacyView(service: AnalyticsService): PrivacyView {
  if (!service.isConfigured()) return 'inactive'
  const consent = service.getConsent()
  if (consent.browserOptOut) return 'browser-opt-out'
  return consent.allowed ? 'on' : 'off'
}
