import { projectsContent } from '../../../content'
import { PROJECTS_CONTINUE_EVENT } from '../../../shared/scene/portfolioScene'

const COPY = projectsContent.continue

/**
 * "PRESS [SPACE] TO CONTINUE" — centred in the black band under the settled
 * panel. The Space key itself is handled by the Projects scroll assist; this
 * control mirrors it for pointer / keyboard focus users. Inert while hidden.
 */
export function ProjectsContinueHint({ visible }: { visible: boolean }) {
  return (
    <button
      type="button"
      className="projects-continue"
      data-visible={visible ? 'true' : 'false'}
      inert={!visible}
      aria-label={COPY.ariaLabel}
      aria-keyshortcuts={COPY.keyHint}
      onClick={() => window.dispatchEvent(new Event(PROJECTS_CONTINUE_EVENT))}
    >
      <span aria-hidden="true">{COPY.prefix}</span>
      <kbd className="projects-continue__key" aria-hidden="true">
        {COPY.key}
      </kbd>
      <span aria-hidden="true">{COPY.suffix}</span>
    </button>
  )
}
