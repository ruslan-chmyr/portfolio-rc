import { PROJECT_BOOK_META } from '../../model/projectBookConfig'

/** Quiet placeholder while the prefetched chunk finishes — no visible chrome. */
export function BookLoading() {
  return (
    <div
      className="project-book-loading"
      role="status"
      aria-live="polite"
      aria-label={PROJECT_BOOK_META.loadingLabel}
    />
  )
}
