import type { AnalyticsConsentMode, RuntimeAnalyticsConfig } from './analyticsConfig'
import {
  hasBrowserOptOut,
  readStoredConsent,
  resolveConsentStatus,
  writeStoredConsent,
  type ConsentStatus,
} from './analyticsConsent'
import {
  validateAnalyticsEvent,
  withAnalyticsContext,
  type AnalyticsCallerProps,
  type AnalyticsContext,
  type AnalyticsEventName,
} from './analyticsEvents'
import { sanitizeReferrer, sanitizeTrackedUrl } from './sanitizeUrl'

/** The part of Umami's tracker this service uses (`window.umami`). */
export type UmamiTracker = {
  track: (name: string, data?: Record<string, string | number>) => unknown
}

declare global {
  interface Window {
    umami?: UmamiTracker
  }
}

export const UMAMI_SCRIPT_ID = 'portfolio-umami'
/** Global the tracker's `data-before-send` names; defined before the script loads. */
export const UMAMI_BEFORE_SEND_GLOBAL = '__portfolioUmamiBeforeSend'
/** Events buffered while the script loads; older ones are dropped beyond this. */
export const MAX_QUEUED_EVENTS = 30

export type AnalyticsStatus =
  /** Not configured for this build (or not in a browser). */
  | 'disabled'
  /** Configured, but the visitor (or browser) has not allowed it. */
  | 'no-consent'
  /** Allowed; `init()` has not run yet. */
  | 'idle'
  | 'loading'
  | 'ready'
  /** The script failed to load (blocked, offline) or did not expose the tracker. */
  | 'unavailable'

export type AnalyticsService = {
  /** Loads the tracker once, if configured and allowed. Safe to call repeatedly. */
  init(): void
  /** Validates and sends (or buffers) an event. Never throws; returns whether it was accepted. */
  track<N extends AnalyticsEventName>(name: N, props: AnalyticsCallerProps<N>): boolean
  /** Like `track`, at most once per page visit for `key` (e.g. a section or milestone). */
  trackOnce<N extends AnalyticsEventName>(key: string, name: N, props: AnalyticsCallerProps<N>): boolean
  /** Configured for this build and allowed by the visitor. */
  isEnabled(): boolean
  /** The tracker script is loaded and usable. */
  isAvailable(): boolean
  isConfigured(): boolean
  getStatus(): AnalyticsStatus
  getConsent(): ConsentStatus
  setConsent(choice: 'granted' | 'denied'): void
  /** Notified on status and consent changes (for the privacy control). */
  subscribe(listener: () => void): () => void
  readonly context: AnalyticsContext
  readonly consentMode: AnalyticsConsentMode
}

export type CreateAnalyticsOptions = {
  config: RuntimeAnalyticsConfig
  context: AnalyticsContext
  /** Defaults to the global window; `undefined` outside a browser. */
  getWindow?: () => Window | undefined
  /** Development diagnostics for rejected payloads. Defaults to silent. */
  warn?: (message: string) => void
}

type UmamiPayload = Record<string, unknown> & { url?: unknown; referrer?: unknown }

type ScriptState = 'idle' | 'loading' | 'ready' | 'unavailable'

export function createAnalytics(options: CreateAnalyticsOptions): AnalyticsService {
  const { config, context } = options
  const getWindow = options.getWindow ?? (() => (typeof window === 'undefined' ? undefined : window))
  const warn = options.warn ?? (() => {})
  const configured = config.umami.enabled

  let scriptState: ScriptState = 'idle'
  let sessionChoice: 'granted' | 'denied' | null = null
  const queue: [string, Record<string, string | number>][] = []
  const sentOnce = new Set<string>()
  const listeners = new Set<() => void>()

  const notify = () => {
    for (const listener of listeners) {
      try {
        listener()
      } catch {
        // A broken subscriber must not affect analytics or the page.
      }
    }
  }

  const storage = (): Storage | null => {
    try {
      return getWindow()?.localStorage ?? null
    } catch {
      return null
    }
  }

  const getConsent = (): ConsentStatus => {
    const win = getWindow()
    const stored = readStoredConsent(storage())
    return resolveConsentStatus({
      mode: config.consentMode,
      // A choice made this page wins when storage is unavailable.
      choice: sessionChoice ?? stored,
      browserOptOut: hasBrowserOptOut(win?.navigator, win as { doNotTrack?: string } | undefined),
    })
  }

  const getStatus = (): AnalyticsStatus => {
    if (!configured || !getWindow()) return 'disabled'
    if (!getConsent().allowed) return 'no-consent'
    return scriptState
  }

  const send = (name: string, data: Record<string, string | number>) => {
    try {
      getWindow()?.umami?.track(name, data)
    } catch {
      // The tracker must never break an interaction.
    }
  }

  const flush = () => {
    const pending = queue.splice(0)
    if (!getConsent().allowed) return
    for (const [name, data] of pending) send(name, data)
  }

  const beforeSend = (_type: unknown, payload: unknown): UmamiPayload | false => {
    try {
      if (!getConsent().allowed) return false
      if (typeof payload !== 'object' || payload === null) return false
      const next: UmamiPayload = { ...(payload as UmamiPayload) }
      if (typeof next.url === 'string') next.url = sanitizeTrackedUrl(next.url)
      if (typeof next.referrer === 'string') next.referrer = sanitizeReferrer(next.referrer)
      return next
    } catch {
      return false
    }
  }

  const load = () => {
    const win = getWindow()
    if (!win || scriptState !== 'idle') return
    const doc = win.document
    if (doc.getElementById(UMAMI_SCRIPT_ID)) {
      // Another instance (HMR, duplicate bundle) already injected it.
      scriptState = win.umami ? 'ready' : 'loading'
      return
    }
    try {
      ;(win as unknown as Record<string, unknown>)[UMAMI_BEFORE_SEND_GLOBAL] = beforeSend
      const script = doc.createElement('script')
      script.id = UMAMI_SCRIPT_ID
      script.async = true
      script.defer = true
      script.src = config.umami.scriptUrl
      script.dataset.websiteId = config.umami.websiteId
      script.dataset.beforeSend = UMAMI_BEFORE_SEND_GLOBAL
      script.dataset.doNotTrack = 'true'
      script.dataset.excludeHash = 'true'
      if (config.umami.domains.length) script.dataset.domains = config.umami.domains.join(',')
      script.addEventListener('load', () => {
        scriptState = typeof win.umami?.track === 'function' ? 'ready' : 'unavailable'
        if (scriptState === 'ready') flush()
        else queue.length = 0
        notify()
      })
      script.addEventListener('error', () => {
        scriptState = 'unavailable'
        queue.length = 0
        notify()
      })
      scriptState = 'loading'
      doc.head.append(script)
    } catch {
      scriptState = 'unavailable'
    }
    notify()
  }

  const init = () => {
    if (getStatus() !== 'idle') return
    load()
  }

  const accept = (name: AnalyticsEventName, props: unknown): boolean => {
    const status = getStatus()
    if (status === 'disabled' || status === 'no-consent' || status === 'unavailable') return false
    const payload = withAnalyticsContext(name, props as never, context)
    const result = validateAnalyticsEvent(name, payload)
    if (!result.ok) {
      warn(`[analytics] dropped event: ${result.problem}`)
      return false
    }
    const data = payload as Record<string, string | number>
    if (status === 'ready') {
      send(name, data)
    } else {
      if (queue.length >= MAX_QUEUED_EVENTS) queue.shift()
      queue.push([name, data])
    }
    return true
  }

  const track: AnalyticsService['track'] = (name, props) => {
    try {
      return accept(name, props)
    } catch {
      return false
    }
  }

  const trackOnce: AnalyticsService['trackOnce'] = (key, name, props) => {
    const id = `${name}:${key}`
    if (sentOnce.has(id)) return false
    const accepted = track(name, props)
    if (accepted) sentOnce.add(id)
    return accepted
  }

  const setConsent = (choice: 'granted' | 'denied') => {
    sessionChoice = choice
    writeStoredConsent(storage(), choice)
    if (choice === 'denied') queue.length = 0
    // Granting consent loads the tracker now (opt-in mode, or after a revoke).
    if (getStatus() === 'idle') load()
    notify()
  }

  return {
    init,
    track,
    trackOnce,
    isEnabled: () => configured && getStatus() !== 'disabled' && getConsent().allowed,
    isAvailable: () => getStatus() === 'ready',
    isConfigured: () => configured,
    getStatus,
    getConsent,
    setConsent,
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    context,
    consentMode: config.consentMode,
  }
}
