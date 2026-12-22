import { useCallback, useId, useRef, useSyncExternalStore } from 'react'
import { analytics as defaultAnalytics } from '../../../app/analytics/portfolioAnalytics'
import { footerContent } from '../../../content'
import type { AnalyticsService } from '../../../shared/analytics/createAnalytics'
import { resolvePrivacyView, type PrivacyView } from '../lib/privacyView'

const COPY = footerContent.privacy

/**
 * Footer "Privacy" control: a native modal dialog (top layer, so the
 * viewport-fitted Contact layout never shifts) with the privacy notice and,
 * when analytics is active, a switch to turn it off or on.
 */
export function PrivacySettings({ service = defaultAnalytics }: { service?: AnalyticsService }) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const noteId = useId()

  const subscribe = useCallback((listener: () => void) => service.subscribe(listener), [service])
  const getView = useCallback(() => resolvePrivacyView(service), [service])
  const view = useSyncExternalStore(subscribe, getView, () => 'inactive' as PrivacyView)

  const open = () => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (typeof dialog.showModal === 'function') dialog.showModal()
    else dialog.setAttribute('open', '')
  }
  const close = () => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (typeof dialog.close === 'function') dialog.close()
    else dialog.removeAttribute('open')
  }

  const switchable = view === 'on' || view === 'off'
  const note =
    view === 'inactive' ? COPY.inactive : view === 'browser-opt-out' ? COPY.browserOptOut : COPY.saved

  return (
    <>
      <button
        type="button"
        className="contact-footer__privacy"
        aria-haspopup="dialog"
        aria-label={COPY.openLabel}
        onClick={open}
      >
        {COPY.open}
      </button>
      <dialog
        ref={dialogRef}
        className="privacy-dialog"
        aria-labelledby={titleId}
        onClick={(event) => {
          // Backdrop click closes (the dialog element itself is the backdrop target).
          if (event.target === event.currentTarget) close()
        }}
      >
        <div className="privacy-dialog__body">
          <h2 id={titleId} className="privacy-dialog__title">
            {COPY.title}
          </h2>
          <p className="privacy-dialog__text">{COPY.summary}</p>
          <p className="privacy-dialog__text">{COPY.collected}</p>
          {switchable ? (
            <div className="privacy-dialog__setting">
              <span className="privacy-dialog__label" id={`${noteId}-label`}>
                {COPY.switchLabel}
              </span>
              <button
                type="button"
                role="switch"
                className="privacy-dialog__switch"
                aria-checked={view === 'on'}
                aria-labelledby={`${noteId}-label`}
                aria-describedby={noteId}
                onClick={() => service.setConsent(view === 'on' ? 'denied' : 'granted')}
              >
                <span className="privacy-dialog__switch-track" aria-hidden="true">
                  <span className="privacy-dialog__switch-thumb" />
                </span>
                <span className="privacy-dialog__switch-state">{view === 'on' ? COPY.on : COPY.off}</span>
              </button>
            </div>
          ) : null}
          <p id={noteId} className="privacy-dialog__note">
            {note}
          </p>
          <button type="button" className="privacy-dialog__close" onClick={close}>
            {COPY.close}
          </button>
        </div>
      </dialog>
    </>
  )
}
