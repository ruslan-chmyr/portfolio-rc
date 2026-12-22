import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { footerContent } from '../../../content'
import { DISABLED_ANALYTICS } from '../../../shared/analytics/analyticsConfig'
import { ANALYTICS_CONSENT_STORAGE_KEY } from '../../../shared/analytics/analyticsConsent'
import { createAnalytics, type AnalyticsService } from '../../../shared/analytics/createAnalytics'
import { readyAnalytics, resetAnalyticsDom } from '../../../shared/analytics/__fixtures__/analyticsTestUtils'
import { PrivacySettings } from './PrivacySettings'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const COPY = footerContent.privacy

describe('PrivacySettings', () => {
  let host: HTMLDivElement
  let root: Root

  const render = (service: AnalyticsService) => {
    act(() => root.render(createElement(PrivacySettings, { service })))
  }
  const toggle = () => host.querySelector<HTMLButtonElement>('[role="switch"]')

  beforeEach(() => {
    resetAnalyticsDom()
    Object.defineProperty(window.navigator, 'globalPrivacyControl', { value: undefined, configurable: true })
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })
  afterEach(() => {
    act(() => root.unmount())
    host.remove()
  })

  it('opens a labelled dialog from the footer button', () => {
    render(readyAnalytics().service)
    const button = host.querySelector<HTMLButtonElement>('.contact-footer__privacy')!
    expect(button.textContent).toBe(COPY.open)
    expect(button.getAttribute('aria-haspopup')).toBe('dialog')
    const dialog = host.querySelector('dialog')!
    expect(dialog.getAttribute('aria-labelledby')).toBe(host.querySelector('h2')!.id)
    act(() => button.click())
    expect(dialog.open).toBe(true)
  })

  it('turns analytics off and on, saving the choice', () => {
    const { service } = readyAnalytics()
    render(service)
    expect(toggle()!.getAttribute('aria-checked')).toBe('true')
    act(() => toggle()!.click())
    expect(toggle()!.getAttribute('aria-checked')).toBe('false')
    expect(service.isEnabled()).toBe(false)
    expect(window.localStorage.getItem(ANALYTICS_CONSENT_STORAGE_KEY)).toBe('denied')
    act(() => toggle()!.click())
    expect(service.isEnabled()).toBe(true)
  })

  it('explains, without a switch, when analytics is not active on this build', () => {
    render(createAnalytics({ config: DISABLED_ANALYTICS, context: { profile: 'frontend', language: 'en' } }))
    expect(toggle()).toBeNull()
    expect(host.textContent).toContain(COPY.inactive)
  })

  it('respects a browser opt-out signal', () => {
    Object.defineProperty(window.navigator, 'globalPrivacyControl', { value: true, configurable: true })
    render(readyAnalytics().service)
    expect(toggle()).toBeNull()
    expect(host.textContent).toContain(COPY.browserOptOut)
  })
})
