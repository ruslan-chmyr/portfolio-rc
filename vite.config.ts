import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import metadata from './src/content/en/metadata.json' with { type: 'json' }

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
}

/** Inject document metadata from content at build/serve time (static HTML, no runtime cost). */
function contentMetadata(): Plugin {
  return {
    name: 'portfolio-content-metadata',
    transformIndexHtml(html) {
      return html.replace('%CONTENT_TITLE%', escapeHtml(metadata.title))
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), contentMetadata()],
  worker: {
    format: 'es',
  },
})
