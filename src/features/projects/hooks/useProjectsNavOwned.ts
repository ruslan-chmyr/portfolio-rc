import { useEffect, useState } from 'react'
import {
  isProjectsBookStaged,
  isProjectsNavOwned,
  isProjectsSettled,
} from '../../../shared/scene/portfolioScene'

function useRootSceneFlag(read: () => boolean, attribute: string): boolean {
  const [value, setValue] = useState(() =>
    typeof document === 'undefined' ? false : read(),
  )

  useEffect(() => {
    const root = document.documentElement
    const sync = () => setValue(read())
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(root, { attributes: true, attributeFilter: [attribute] })
    return () => observer.disconnect()
  }, [read, attribute])

  return value
}

/**
 * True once the blue Projects panel has fully arrived and owns chrome/nav.
 */
export function useProjectsNavOwned(): boolean {
  return useRootSceneFlag(isProjectsNavOwned, 'data-projects-nav')
}

/**
 * True once the entrance flight is far enough along to mount the book, so it
 * travels in with the panel and is present when the panel arrives.
 */
export function useProjectsBookStaged(): boolean {
  return useRootSceneFlag(isProjectsBookStaged, 'data-projects-stage')
}

/**
 * True only while the panel is fully presented and at rest — book input and
 * the continue shortcut are live only then.
 */
export function useProjectsSettled(): boolean {
  return useRootSceneFlag(isProjectsSettled, 'data-projects-settled')
}
