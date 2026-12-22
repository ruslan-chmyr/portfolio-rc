import { sanitizeTrackedUrl } from './sanitizeUrl'

type SpeedInsightsModule = Pick<typeof import('@vercel/speed-insights'), 'injectSpeedInsights'>

export type SpeedInsightsOptions = {
  enabled: boolean
  /** Checked when starting and before every report (consent, browser opt-out). */
  isAllowed: () => boolean
  /** Lazy module import; injectable for tests. */
  load?: () => Promise<SpeedInsightsModule>
  /** Defers injection until the browser is idle after load. Injectable for tests. */
  schedule?: (task: () => void) => void
}

export type SpeedInsightsController = {
  /** Injects Vercel Speed Insights once, when enabled and allowed. Never throws. */
  start(): void
  readonly started: boolean
}

/** After `load`, then on idle: keeps the reporter out of LCP and the intro animation. */
export function scheduleAfterLoad(task: () => void): void {
  const run = () => {
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number })
      .requestIdleCallback
    if (idle) idle(task, { timeout: 5_000 })
    else window.setTimeout(task, 1_500)
  }
  if (document.readyState === 'complete') run()
  else window.addEventListener('load', run, { once: true })
}

/**
 * Vercel Speed Insights (LCP, INP, CLS, FCP, TTFB from real visitors). The
 * script is served by Vercel at `/_vercel/speed-insights/script.js`; the
 * single-page app reports one route, `/`. Report URLs pass the same
 * sanitizer as Umami (UTM parameters only).
 */
export function createSpeedInsights(options: SpeedInsightsOptions): SpeedInsightsController {
  const load = options.load ?? (() => import('@vercel/speed-insights'))
  const schedule = options.schedule ?? scheduleAfterLoad
  let started = false

  return {
    start() {
      if (started || !options.enabled || !options.isAllowed()) return
      started = true
      schedule(() => {
        load()
          .then(({ injectSpeedInsights }) => {
            injectSpeedInsights({
              framework: 'vite',
              route: '/',
              beforeSend: (event) =>
                options.isAllowed() ? { ...event, url: sanitizeTrackedUrl(event.url) } : null,
            })
          })
          .catch(() => {
            // Blocked or offline: performance reporting is best-effort.
          })
      })
    },
    get started() {
      return started
    },
  }
}
