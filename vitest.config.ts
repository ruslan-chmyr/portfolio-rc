import { defineConfig } from 'vitest/config'
import { portfolioProfile } from './config/portfolioProfilePlugin.ts'

export default defineConfig({
  // Same profile resolution as the app build (alias + __PORTFOLIO_PROFILE__).
  // Vitest bundles its own Vite version; the plugin only uses stable hooks.
  plugins: [portfolioProfile() as never],
  test: {
    environment: 'node',
    environmentMatchGlobs: [
      ['src/shared/lib/pointer/coordinates.test.ts', 'jsdom'],
      ['src/features/intro/lib/attachIntroTheme.test.ts', 'jsdom'],
      ['src/features/intro/lib/createIntroScrollHandoff.test.ts', 'jsdom'],
      ['src/features/skills/hooks/useSkillCategoryTransition.test.ts', 'jsdom'],
      ['src/features/skills/hooks/useNearViewport.test.ts', 'jsdom'],
      ['src/features/skills/hooks/useSkillsKeyboardModule.test.ts', 'jsdom'],
      ['src/features/skills/lib/createSkillsSceneHandoff.test.ts', 'jsdom'],
      ['src/features/projects/lib/createProjectsScrollController.test.ts', 'jsdom'],
      ['src/shared/analytics/createAnalytics.test.ts', 'jsdom'],
      ['src/app/analytics/*.test.ts', 'jsdom'],
      ['src/features/projects/lib/projectBookAnalytics.test.ts', 'jsdom'],
      ['src/features/skills/lib/skillsAnalytics.test.ts', 'jsdom'],
      ['src/features/contact/components/PrivacySettings.test.ts', 'jsdom'],
    ],
    include: ['src/**/*.test.ts', 'api/**/*.test.ts'],
  },
})
