import type { RuntimeProfile } from './profileConfig'

/** Replaced at build time by `config/portfolioProfilePlugin.ts`. */
declare const __PORTFOLIO_PROFILE__: RuntimeProfile

/**
 * The profile this bundle was built for. Resolved and validated once by the
 * Vite plugin; never re-resolved in the browser and not switchable at runtime.
 */
export const activeProfile: RuntimeProfile = __PORTFOLIO_PROFILE__
