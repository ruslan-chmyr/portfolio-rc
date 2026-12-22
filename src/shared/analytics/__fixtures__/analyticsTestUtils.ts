import type { RuntimeAnalyticsConfig } from '../analyticsConfig'
import { createAnalytics, UMAMI_SCRIPT_ID, type AnalyticsService } from '../createAnalytics'

export const TEST_WEBSITE_ID = '3f8a1c2e-4b5d-4e6f-8a9b-0c1d2e3f4a5b'
export const TEST_SCRIPT_URL = 'https://analytics.example.test/script.js'

export function enabledConfig(overrides: Partial<RuntimeAnalyticsConfig> = {}): RuntimeAnalyticsConfig {
  return {
    umami: { enabled: true, websiteId: TEST_WEBSITE_ID, scriptUrl: TEST_SCRIPT_URL, domains: [] },
    speedInsights: { enabled: false },
    consentMode: 'opt-out',
    ...overrides,
  }
}

export type TrackCall = [name: string, data: Record<string, string | number> | undefined]

/**
 * A service whose tracker is already "loaded": a stub `window.umami` and an
 * existing script element, so nothing is fetched. Calls are recorded.
 */
export function readyAnalytics(win: Window = window): { service: AnalyticsService; calls: TrackCall[] } {
  const calls: TrackCall[] = []
  win.umami = { track: (name, data) => calls.push([name, data]) }
  if (!win.document.getElementById(UMAMI_SCRIPT_ID)) {
    const marker = win.document.createElement('script')
    marker.id = UMAMI_SCRIPT_ID
    win.document.head.append(marker)
  }
  const service = createAnalytics({
    config: enabledConfig(),
    context: { profile: 'frontend', language: 'en' },
    getWindow: () => win,
  })
  service.init()
  return { service, calls }
}

/** In-memory Storage (Node's own `localStorage` global can shadow jsdom's). */
export function memoryStorage(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial))
  return {
    get length() {
      return data.size
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => [...data.keys()][index] ?? null,
    removeItem: (key) => void data.delete(key),
    setItem: (key, value) => void data.set(key, String(value)),
  }
}

/** Removes the tracker stub and script, and installs a fresh, empty localStorage. */
export function resetAnalyticsDom(win: Window = window): void {
  win.document.getElementById(UMAMI_SCRIPT_ID)?.remove()
  delete win.umami
  Object.defineProperty(win, 'localStorage', { value: memoryStorage(), configurable: true })
}
