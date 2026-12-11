import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { portfolioProfile } from './config/portfolioProfilePlugin.ts'

// https://vite.dev/config/
export default defineConfig({
  // Resolves VITE_PORTFOLIO_PROFILE once: content alias, runtime constant,
  // static SEO metadata and profile assets (see docs/CONTENT_PROFILES.md).
  plugins: [react(), portfolioProfile()],
  worker: {
    format: 'es',
  },
})
