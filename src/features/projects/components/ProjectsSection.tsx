import { useMemo, useRef, useState } from 'react'
import { projectsContent } from '../../../content'
import { useNearViewport } from '../../skills/hooks/useNearViewport'
import { canUseWebGL } from '../../skills/lib/webglSupport'
import { useProjectBookPreloadTrigger } from '../hooks/useProjectBookPreloadTrigger'
import { useProjectsBookModule } from '../hooks/useProjectsBookModule'
import {
  useProjectsBookStaged,
  useProjectsSettled,
} from '../hooks/useProjectsNavOwned'
import { useProjectsPresentation } from '../hooks/useProjectsPresentation'
import { useProjectsScrollTransition } from '../hooks/useProjectsScrollTransition'
import { describeSpreadChange, useProjectBookAnalytics } from '../lib/projectBookAnalytics'
import { isProjectsContentReady } from '../lib/projectsScrollConfig'
import { PROJECT_BOOK_ENTRIES } from '../model/projectBookData'
import { BookLoading } from './book/BookLoading'
import { ProjectsContinueHint } from './ProjectsContinueHint'
import { ProjectBookFallback } from './book/ProjectBookFallback'
import '../styles/projects.css'
import '../styles/project-book.css'

export function ProjectsSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const pinRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  const scrollTargets = useMemo(
    () => ({
      sectionRef,
      pinRef,
      panelRef,
    }),
    [],
  )

  const { mode, bookFallback, reducedMotion } = useProjectsPresentation()
  useProjectsScrollTransition(scrollTargets, mode)

  const bookStaged = useProjectsBookStaged()
  const settled = useProjectsSettled()
  const [webgl] = useState(() => canUseWebGL())
  const sectionNear = useNearViewport(sectionRef, {
    rootMargin: '40% 0px',
    threshold: 0.01,
    latch: true,
    enabled: mode === 'static',
  })
  const contentReady = isProjectsContentReady({
    mode,
    staged: bookStaged,
    sectionNear,
  })

  const canUseBook = webgl && !bookFallback
  const shouldPreload = useProjectBookPreloadTrigger(sectionRef, canUseBook)
  // Canvas mounts mid-flight (staged) so the book lands with the panel —
  // never during live Skills or early in the Experience → Projects wipe.
  const shouldMount = contentReady && canUseBook

  const { status, Component: ProjectBookScene } =
    useProjectsBookModule(shouldPreload)

  const [fallbackSpread, setFallbackSpread] = useState(0)
  useProjectBookAnalytics(fallbackSpread, PROJECT_BOOK_ENTRIES, describeSpreadChange)
  const showBookContent = contentReady
  const show3d =
    shouldMount &&
    Boolean(ProjectBookScene) &&
    status !== 'error'
  const showFallback = !show3d && (status === 'error' || bookFallback || !webgl)

  return (
    <section
      ref={sectionRef}
      id="projects"
      className="projects-section"
      aria-label={projectsContent.section.ariaLabel}
      data-projects-book={
        !showBookContent
          ? 'idle'
          : show3d
            ? 'webgl'
            : showFallback
              ? 'fallback'
              : 'loading'
      }
    >
      <div ref={pinRef} className="projects-section__pin">
        <div ref={panelRef} className="projects-section__panel">
          {showBookContent ? (
            <div className="projects-section__book-slot">
              {show3d && ProjectBookScene ? (
                <ProjectBookScene
                  entries={PROJECT_BOOK_ENTRIES}
                  reducedMotion={reducedMotion}
                  sectionVisible={contentReady}
                  // Scroll mode: book input only once the panel is at rest.
                  interactive={mode === 'static' ? contentReady : settled}
                />
              ) : showFallback ? (
                <ProjectBookFallback
                  entries={PROJECT_BOOK_ENTRIES}
                  spreadIndex={fallbackSpread}
                  onSelect={setFallbackSpread}
                />
              ) : (
                <BookLoading />
              )}
            </div>
          ) : null}
        </div>
        {mode === 'scroll' ? <ProjectsContinueHint visible={settled} /> : null}
      </div>
    </section>
  )
}
