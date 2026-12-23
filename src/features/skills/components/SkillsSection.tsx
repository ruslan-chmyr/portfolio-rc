import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { analytics } from '../../../app/analytics/portfolioAnalytics'
import { findPortfolioSection, formatPortfolioSectionLabel } from '../../../app/portfolio'
import { skillsContent } from '../../../content'
import {
  cancelScheduledScrollTriggerRefresh,
  scheduleScrollTriggerRefresh,
  type ScrollTriggerRefreshState,
} from '../../../shared/scene/portfolioScene'
import { portfolioSurfaceTone, useTheme } from '../../../shared/theme'
import { useKeyboardSound } from '../hooks/useKeyboardSound'
import { useNearViewport } from '../hooks/useNearViewport'
import { useSkillCategoryTransition } from '../hooks/useSkillCategoryTransition'
import { useSkillsKeyboardModule } from '../hooks/useSkillsKeyboardModule'
import { useSkillsSceneTransition } from '../hooks/useSkillsSceneTransition'
import {
  shouldPlayEngageSound,
  type SkillEngageOptions,
} from '../lib/skillEngagement'
import { resolveInspectedSkill, resolveSkillInspection } from '../lib/skillSelection'
import { useSkillInteractionAnalytics } from '../lib/skillsAnalytics'
import { SKILLS_KEYBOARD_LOAD } from '../lib/skillsKeyboardLoadConfig'
import { toRelatedSkillSet } from '../lib/storyHighlight'
import type { StoryFocusPhase } from '../lib/storyFocusTransition'
import { isStoryFocusActive } from '../lib/storyFocusTransition'
import { resolveSkillsKeyboardMode } from '../lib/skillsKeyboardMode'
import { canUseWebGL, prefersReducedMotion } from '../lib/webglSupport'
import {
  type SkillBoardCategory,
  type SkillId,
} from '../model/skillsConfig'
import {
  getEngineeringStory,
  type EngineeringStoryId,
} from '../model/storiesConfig'
import { SkillCategorySelector } from './SkillCategorySelector'
import { SkillInspection } from './SkillInspection'
import { SkillSoundToggle } from './SkillSoundToggle'
import { SkillsKeyboardFallback } from './SkillsKeyboardFallback'
import { StoriesPanel } from './stories/StoriesPanel'
import '../styles/skills.css'

const SKILLS_SECTION = findPortfolioSection('expertise')!
const SKILLS_SECTION_LABEL = formatPortfolioSectionLabel(
  SKILLS_SECTION.number,
  SKILLS_SECTION.title,
)

export function SkillsSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const holdRef = useRef<HTMLDivElement>(null)
  const inspectionRef = useRef<HTMLDivElement>(null)
  const footerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const storiesRef = useRef<HTMLElement>(null)
  const sceneTargets = useMemo(
    () => ({
      sectionRef,
      holdRef,
      inspectionRef,
      footerRef,
      stageRef,
      storiesRef,
    }),
    [],
  )

  const { theme } = useTheme()
  const surfaceTone = portfolioSurfaceTone(theme)
  const [webgl] = useState(() => canUseWebGL())
  const [reducedMotion, setReducedMotion] = useState(() => prefersReducedMotion())
  const [selectedSkillId, setSelectedSkillId] = useState<SkillId | null>(null)
  const [focusedStoryId, setFocusedStoryId] = useState<EngineeringStoryId | null>(
    null,
  )
  const [storyPhase, setStoryPhase] = useState<StoryFocusPhase>('explore')
  const { soundEnabled, toggleSound, playKeyClick } = useKeyboardSound()
  const {
    activeCategory,
    displayCategory,
    isFlipping,
    flipNonce,
    selectCategory,
    handleFlipSwap,
    handleFlipComplete,
  } = useSkillCategoryTransition()

  // Defer Three/R3F until Skills approaches the viewport (or immediately without IO).
  const nearViewport = useNearViewport(sectionRef, {
    rootMargin: SKILLS_KEYBOARD_LOAD.rootMargin,
    threshold: SKILLS_KEYBOARD_LOAD.threshold,
    latch: true,
    enabled: webgl,
  })
  const { status: keyboardModuleStatus, Component: SkillsKeyboardCanvas } =
    useSkillsKeyboardModule(webgl && nearViewport)

  const focusedStory = getEngineeringStory(focusedStoryId)
  const relatedSkillIds = useMemo(
    () => toRelatedSkillSet(focusedStory?.relatedSkillIds),
    [focusedStory],
  )
  const storyFocusActive = isStoryFocusActive(storyPhase)

  useSkillsSceneTransition(sceneTargets)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReducedMotion(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  const handleSelectCategory = useCallback(
    (category: SkillBoardCategory) => {
      // The selector only calls this for a different, unlocked board.
      analytics.track('skill_board_switch', {
        previous_board: activeCategory,
        current_board: category,
      })
      setSelectedSkillId(null)
      selectCategory(category)
    },
    [activeCategory, selectCategory],
  )

  const handleEngageSkill = useCallback(
    (skillId: SkillId, options?: SkillEngageOptions) => {
      if (isFlipping) return
      // Story Focus: only related skills stay pressable.
      if (relatedSkillIds && !relatedSkillIds.has(skillId)) return
      setSelectedSkillId((current) => {
        const next = resolveSkillInspection(current, skillId)
        return current === next ? current : next
      })
      if (shouldPlayEngageSound(options) && soundEnabled) playKeyClick()
    },
    [isFlipping, playKeyClick, relatedSkillIds, soundEnabled],
  )

  const handleClearInspection = useCallback(() => {
    if (isFlipping) return
    setSelectedSkillId(null)
  }, [isFlipping])

  const handleOpenStory = useCallback(
    (storyId: EngineeringStoryId) => {
      const story = getEngineeringStory(storyId)
      if (!story) return
      analytics.track('story_open', { story_id: story.id })
      setFocusedStoryId(story.id)
      setSelectedSkillId((current) => {
        if (!current) return current
        return story.relatedSkillIds.includes(current) ? current : null
      })
      // Always spin once on open — even when the board category stays the same.
      selectCategory(story.category, { forceFlip: true })
    },
    [selectCategory],
  )

  const handleCloseStoryStart = useCallback(() => {
    // Always spin once on close, in parallel with the column expand.
    selectCategory(activeCategory, { forceFlip: true })
  }, [activeCategory, selectCategory])

  const handleCloseStory = useCallback(() => {
    setFocusedStoryId(null)
  }, [])

  // Story Focus hides inspection for keys that are no longer interactive.
  const selectedSkill = resolveInspectedSkill(selectedSkillId, activeCategory, relatedSkillIds)
  useSkillInteractionAnalytics(selectedSkill?.id ?? null, activeCategory)
  // Mode attribute is also driven by GSAP during transitions; keep a coherent fallback.
  const mode = storyFocusActive ? 'story-focus' : 'explore'

  // The 3D board crashed after loading: same permanent 2D layout as a failed load.
  const [canvasFailed, setCanvasFailed] = useState(false)
  const handleCanvasError = useCallback(() => setCanvasFailed(true), [])
  const keyboardMode = resolveSkillsKeyboardMode({
    webgl,
    status: keyboardModuleStatus,
    hasComponent: Boolean(SkillsKeyboardCanvas),
    canvasFailed,
  })
  const canvasReady = keyboardMode === 'webgl'

  // A runtime failure grows the stage after ScrollTrigger measured the page.
  const keyboardFailed = keyboardMode === 'error'
  useEffect(() => {
    if (!keyboardFailed) return
    const refreshState: ScrollTriggerRefreshState = { raf: 0, pending: false }
    let mounted = true
    scheduleScrollTriggerRefresh(refreshState, () => mounted)
    return () => {
      mounted = false
      cancelScheduledScrollTriggerRefresh(refreshState)
    }
  }, [keyboardFailed])

  return (
    // Settled-hold container: Skills sticks here briefly once it covers the viewport.
    <div ref={holdRef} className="skills-scene-hold">
      <section
        ref={sectionRef}
        id="expertise"
        className="skills-section"
        data-skills-mode={mode}
        data-skills-entrance="pending"
        data-skills-keyboard={keyboardMode}
        aria-label={SKILLS_SECTION.title}
      >
        {/* Studio backdrop — one shared orbit + floor light ties keyboard and stories together. */}
        <div className="skills-section__backdrop" aria-hidden="true" />
        <div className="skills-section__shell">
          <div className="skills-section__keyboard-panel">
            <div className="skills-section__board">
              <p className="skills-section__index" aria-hidden="true">
                {SKILLS_SECTION_LABEL}
              </p>

              <div ref={inspectionRef} className="skills-section__inspection-slot">
                <SkillInspection skill={selectedSkill} />
              </div>

              <div ref={footerRef} className="skills-section__board-footer">
                {!storyFocusActive ? (
                  <SkillCategorySelector
                    activeCategory={activeCategory}
                    onSelect={handleSelectCategory}
                    locked={isFlipping}
                  />
                ) : null}
                <SkillSoundToggle
                  enabled={soundEnabled}
                  onToggle={toggleSound}
                  disabled={isFlipping}
                />
              </div>

              <div
                ref={stageRef}
                className="skills-section__stage"
                aria-label={skillsContent.board.ariaLabel}
              >
                <div className="skills-section__plinth" aria-hidden="true" />
                {canvasReady && SkillsKeyboardCanvas ? (
                  <SkillsKeyboardCanvas
                    enabled
                    displayCategory={displayCategory}
                    selectedSkillId={selectedSkill?.id ?? null}
                    relatedSkillIds={relatedSkillIds}
                    isFlipping={isFlipping}
                    flipNonce={flipNonce}
                    surfaceTone={surfaceTone}
                    onEngageSkill={handleEngageSkill}
                    onClearInspection={handleClearInspection}
                    onFlipSwap={handleFlipSwap}
                    onFlipComplete={handleFlipComplete}
                    onRuntimeError={handleCanvasError}
                  />
                ) : (
                  <SkillsKeyboardFallback
                    activeCategory={displayCategory}
                    selectedSkillId={selectedSkill?.id ?? null}
                    onEngageSkill={isFlipping ? undefined : handleEngageSkill}
                    onClearInspection={isFlipping ? undefined : handleClearInspection}
                  />
                )}
              </div>
            </div>
          </div>

          <StoriesPanel
            panelRef={storiesRef}
            focusedStoryId={focusedStoryId}
            reducedMotion={reducedMotion}
            surfaceTone={surfaceTone}
            onOpenStory={handleOpenStory}
            onCloseStoryStart={handleCloseStoryStart}
            onCloseStory={handleCloseStory}
            onFocusPhaseChange={setStoryPhase}
          />
        </div>
      </section>
    </div>
  )
}
