import type { SkillsKeyboardModuleStatus } from './skillsKeyboardModuleLoader'

/**
 * `data-skills-keyboard` on the Skills section.
 * - `webgl`: the 3D board is mounted.
 * - `loading` / `pending`: transient 2D placeholder inside the fixed stage band.
 * - `fallback`: no GPU WebGL from the start — permanent 2D layout.
 * - `error`: the 3D board failed at runtime (module load or canvas crash) —
 *   permanent 2D layout, same as `fallback`.
 */
export type SkillsKeyboardMode = 'webgl' | 'loading' | 'pending' | 'fallback' | 'error'

export function resolveSkillsKeyboardMode(input: {
  webgl: boolean
  status: SkillsKeyboardModuleStatus
  hasComponent: boolean
  canvasFailed: boolean
}): SkillsKeyboardMode {
  if (!input.webgl) return 'fallback'
  if (input.status === 'error' || input.canvasFailed) return 'error'
  if (input.status === 'ready' && input.hasComponent) return 'webgl'
  if (input.status === 'loading') return 'loading'
  return 'pending'
}
