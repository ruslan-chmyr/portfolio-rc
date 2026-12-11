import { projectsContent } from '../../../../content'
import { PROJECT_BOOK_META } from '../../model/projectBookConfig'
import type { ProjectBookEntry } from '../../model/projectBookData'

const FALLBACK_COPY = projectsContent.fallback
const FIELDS = projectsContent.fields

type ProjectBookFallbackProps = {
  entries: readonly ProjectBookEntry[]
  spreadIndex: number
  onSelect: (index: number) => void
}

/** Accessible 2D reading surface — also the mobile / no-WebGL path. */
export function ProjectBookFallback({
  entries,
  spreadIndex,
  onSelect,
}: ProjectBookFallbackProps) {
  const active = entries[spreadIndex] ?? entries[0]
  if (!active) {
    return (
      <div className="project-book-fallback">
        <p className="project-book-fallback__empty">{FALLBACK_COPY.empty}</p>
      </div>
    )
  }

  const [cover, ...supporting] = active.images

  return (
    <div className="project-book-fallback" aria-label={PROJECT_BOOK_META.coverTitle}>
      <header className="project-book-fallback__header">
        <p className="project-book-fallback__meta">
          {PROJECT_BOOK_META.coverTitle}
          <span aria-hidden> · </span>
          {PROJECT_BOOK_META.coverLabel}
        </p>
        <p className="project-book-fallback__count" aria-live="polite">
          {active.number} / {active.total}
        </p>
      </header>

      <article
        className="project-book-fallback__spread"
        style={{ ['--project-accent' as string]: active.accent }}
      >
        <div className="project-book-fallback__visual">
          {cover ? (
            <img
              key={cover.src}
              className="project-book-fallback__cover"
              src={cover.src}
              alt={cover.alt}
              width={1280}
              height={720}
              decoding="async"
            />
          ) : null}
          {supporting.length ? (
            <ul className="project-book-fallback__gallery">
              {supporting.map((image) => (
                <li key={image.src}>
                  <img
                    src={image.src}
                    alt={image.alt}
                    width={1280}
                    height={720}
                    loading="lazy"
                    decoding="async"
                  />
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="project-book-fallback__copy">
          <p className="project-book-fallback__category">{active.category}</p>
          <h3 className="project-book-fallback__title">{active.title}</h3>
          <p className="project-book-fallback__subtitle">{active.subtitle}</p>
          <p className="project-book-fallback__summary">{active.overview}</p>
          <p className="project-book-fallback__block">
            <span>{FIELDS.role}</span>
            {active.role}
          </p>
          {active.challenge ? (
            <p className="project-book-fallback__block">
              <span>{FIELDS.challenge}</span>
              {active.challenge}
            </p>
          ) : null}
          {active.contributions.length ? (
            <div className="project-book-fallback__block">
              <span>{FIELDS.contributions}</span>
              <ul className="project-book-fallback__contributions">
                {active.contributions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ) : null}
          {active.technologies.length ? (
            <ul
              className="project-book-fallback__tech"
              aria-label={FIELDS.technologies}
            >
              {active.technologies.map((tech) => (
                <li key={tech}>{tech}</li>
              ))}
            </ul>
          ) : null}
          {active.confidentiality ? (
            <p className="project-book-fallback__note">{active.confidentiality}</p>
          ) : null}
        </div>
      </article>

      <nav className="project-book-fallback__nav" aria-label={FALLBACK_COPY.navLabel}>
        <button
          type="button"
          disabled={spreadIndex <= 0}
          onClick={() => onSelect(spreadIndex - 1)}
        >
          {FALLBACK_COPY.previous}
        </button>
        <ol>
          {entries.map((entry, index) => (
            <li key={entry.id}>
              <button
                type="button"
                aria-current={index === spreadIndex ? 'true' : undefined}
                aria-label={entry.title}
                onClick={() => onSelect(index)}
              >
                {entry.number}
              </button>
            </li>
          ))}
        </ol>
        <button
          type="button"
          disabled={spreadIndex >= entries.length - 1}
          onClick={() => onSelect(spreadIndex + 1)}
        >
          {FALLBACK_COPY.next}
        </button>
      </nav>
    </div>
  )
}
