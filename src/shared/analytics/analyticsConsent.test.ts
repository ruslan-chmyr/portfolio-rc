import { describe, expect, it } from 'vitest'
import {
  ANALYTICS_CONSENT_STORAGE_KEY,
  hasBrowserOptOut,
  readStoredConsent,
  resolveConsentStatus,
  writeStoredConsent,
} from './analyticsConsent'
import { memoryStorage } from './__fixtures__/analyticsTestUtils'

const throwingStorage = {
  getItem() {
    throw new Error('SecurityError')
  },
  setItem() {
    throw new Error('QuotaExceededError')
  },
} as unknown as Storage

describe('consent', () => {
  it('opt-out mode allows analytics until the visitor declines', () => {
    expect(resolveConsentStatus({ mode: 'opt-out', choice: 'unset', browserOptOut: false }).allowed).toBe(true)
    expect(resolveConsentStatus({ mode: 'opt-out', choice: 'denied', browserOptOut: false }).allowed).toBe(false)
  })

  it('opt-in mode waits for an explicit grant', () => {
    expect(resolveConsentStatus({ mode: 'opt-in', choice: 'unset', browserOptOut: false }).allowed).toBe(false)
    expect(resolveConsentStatus({ mode: 'opt-in', choice: 'granted', browserOptOut: false }).allowed).toBe(true)
  })

  it('a browser opt-out signal wins over any choice', () => {
    expect(resolveConsentStatus({ mode: 'opt-out', choice: 'granted', browserOptOut: true }).allowed).toBe(false)
  })

  it('detects Global Privacy Control and Do Not Track', () => {
    expect(hasBrowserOptOut({ doNotTrack: null, globalPrivacyControl: true })).toBe(true)
    expect(hasBrowserOptOut({ doNotTrack: '1' })).toBe(true)
    expect(hasBrowserOptOut({ doNotTrack: null }, { doNotTrack: 'yes' })).toBe(true)
    expect(hasBrowserOptOut({ doNotTrack: '0' })).toBe(false)
    expect(hasBrowserOptOut(undefined)).toBe(false)
  })

  it('stores only the choice, and survives unavailable storage', () => {
    const storage = memoryStorage()
    expect(readStoredConsent(storage)).toBe('unset')
    writeStoredConsent(storage, 'denied')
    expect(storage.getItem(ANALYTICS_CONSENT_STORAGE_KEY)).toBe('denied')
    expect(readStoredConsent(storage)).toBe('denied')
    expect(readStoredConsent(memoryStorage({ [ANALYTICS_CONSENT_STORAGE_KEY]: 'maybe' }))).toBe('unset')
    expect(readStoredConsent(throwingStorage)).toBe('unset')
    expect(() => writeStoredConsent(throwingStorage, 'granted')).not.toThrow()
    expect(readStoredConsent(null)).toBe('unset')
  })
})
