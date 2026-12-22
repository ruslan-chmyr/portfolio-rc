import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { analytics, analyticsConfig } from './app/analytics/portfolioAnalytics'
import { startPageAnalytics } from './app/analytics/startPortfolioAnalytics'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

// Once per page load, outside React: Strict Mode cannot double-start it.
startPageAnalytics({ analytics, config: analyticsConfig })
