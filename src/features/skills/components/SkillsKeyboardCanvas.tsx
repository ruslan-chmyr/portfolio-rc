import {
  Component,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react'
import { Canvas } from '@react-three/fiber'
import {
  shouldClearInspectionOnPointerLeave,
  type SkillEngageOptions,
} from '../lib/skillEngagement'
import { prefersReducedMotion } from '../lib/webglSupport'
import type { SkillBoardCategory, SkillId } from '../model/skillsConfig'
import { SkillsKeyboardA11y } from './SkillsKeyboardA11y'
import { SkillsKeyboardScene } from './keyboard/SkillsKeyboardScene'
import { SkillsKeyboardFallback } from './SkillsKeyboardFallback'
import type { PortfolioSurfaceTone } from '../../../shared/theme'

type EngageSkillHandler = (skillId: SkillId, options?: SkillEngageOptions) => void

export type SkillsKeyboardCanvasProps = {
  enabled: boolean
  displayCategory: SkillBoardCategory
  selectedSkillId: SkillId | null
  relatedSkillIds: ReadonlySet<string> | null
  isFlipping: boolean
  flipNonce: number
  /** Portfolio surface tone — drives the 3D studio lighting only. */
  surfaceTone: PortfolioSurfaceTone
  onEngageSkill: EngageSkillHandler
  onClearInspection: () => void
  onFlipSwap: () => void
  onFlipComplete: () => void
  /** The 3D board crashed after loading; the section shows its 2D layout. */
  onRuntimeError?: () => void
}

type ErrorBoundaryState = { hasError: boolean }

class SkillsKeyboardErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode; onError?: () => void },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch() {
    // Let the section switch to its permanent 2D layout (data-skills-keyboard="error").
    this.props.onError?.()
  }

  render() {
    if (this.state.hasError) return this.props.fallback
    return this.props.children
  }
}

function SkillsKeyboardCanvasInner({
  displayCategory,
  selectedSkillId,
  relatedSkillIds,
  isFlipping,
  flipNonce,
  surfaceTone,
  onEngageSkill,
  onClearInspection,
  onFlipSwap,
  onFlipComplete,
}: Omit<SkillsKeyboardCanvasProps, 'enabled'>) {
  const frameRef = useRef<HTMLDivElement>(null)
  const invalidateRef = useRef<(() => void) | null>(null)
  const [reducedMotion, setReducedMotion] = useState(prefersReducedMotion)
  const [cursor, setCursor] = useState<'pointer' | 'auto'>('auto')
  // Canvas may mount early via rootMargin preload; stay paused until truly visible.
  const [inView, setInView] = useState(false)
  /** Gate first paint until the stage has a real box (avoids wrong-aspect framing). */
  const [sized, setSized] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReducedMotion(mq.matches)
    onChange()
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    const node = frameRef.current
    if (!node) return
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => setInView(Boolean(entry?.isIntersecting)),
      { root: null, threshold: 0.05 },
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const node = frameRef.current
    if (!node) return

    const markSized = () => {
      const { width, height } = node.getBoundingClientRect()
      if (width >= 32 && height >= 32) setSized(true)
    }

    markSized()
    if (typeof ResizeObserver === 'undefined') {
      setSized(true)
      return
    }
    const resize = new ResizeObserver(markSized)
    resize.observe(node)
    return () => resize.disconnect()
  }, [])

  useEffect(() => {
    if (inView) invalidateRef.current?.()
  }, [inView])

  const handlePointerLeave = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (
        !shouldClearInspectionOnPointerLeave({
          isFlipping,
          leavePointerType: event.pointerType || 'mouse',
        })
      ) {
        return
      }
      onClearInspection()
    },
    [isFlipping, onClearInspection],
  )

  return (
    <div
      ref={frameRef}
      className="skills-keyboard__frame"
      data-sized={sized ? 'true' : undefined}
      style={{ cursor: isFlipping ? 'auto' : cursor }}
      onPointerLeave={handlePointerLeave}
    >
      <Canvas
        className="skills-keyboard__canvas"
        dpr={[1, 1.75]}
        shadows
        // Demand + explicit invalidate keeps idle GPU quiet while animations stay smooth.
        frameloop={!inView ? 'never' : 'demand'}
        gl={{
          antialias: true,
          alpha: true,
          powerPreference: 'high-performance',
        }}
        onCreated={({ gl, invalidate }) => {
          gl.setClearColor(0x000000, 0)
          invalidateRef.current = invalidate
          invalidate()
        }}
      >
        <Suspense fallback={null}>
          <SkillsKeyboardScene
            displayCategory={displayCategory}
            selectedSkillId={selectedSkillId}
            relatedSkillIds={relatedSkillIds}
            reducedMotion={reducedMotion}
            isFlipping={isFlipping}
            flipNonce={flipNonce}
            interactionsLocked={isFlipping}
            sectionVisible={inView}
            surfaceTone={surfaceTone}
            onCursorChange={setCursor}
            onEngageSkill={onEngageSkill}
            onFlipSwap={onFlipSwap}
            onFlipComplete={onFlipComplete}
          />
        </Suspense>
      </Canvas>
      <SkillsKeyboardA11y
        category={displayCategory}
        selectedSkillId={selectedSkillId}
        relatedSkillIds={relatedSkillIds}
        disabled={isFlipping}
        onEngageSkill={onEngageSkill}
      />
    </div>
  )
}

export function SkillsKeyboardCanvas({
  enabled,
  displayCategory,
  selectedSkillId,
  relatedSkillIds,
  isFlipping,
  flipNonce,
  surfaceTone,
  onEngageSkill,
  onClearInspection,
  onFlipSwap,
  onFlipComplete,
  onRuntimeError,
}: SkillsKeyboardCanvasProps) {
  if (!enabled) {
    return (
      <SkillsKeyboardFallback
        activeCategory={displayCategory}
        selectedSkillId={selectedSkillId}
        onEngageSkill={isFlipping ? undefined : onEngageSkill}
        onClearInspection={isFlipping ? undefined : onClearInspection}
      />
    )
  }

  return (
    <SkillsKeyboardErrorBoundary
      onError={onRuntimeError}
      fallback={
        <SkillsKeyboardFallback
          activeCategory={displayCategory}
          selectedSkillId={selectedSkillId}
          onEngageSkill={isFlipping ? undefined : onEngageSkill}
          onClearInspection={isFlipping ? undefined : onClearInspection}
        />
      }
    >
      <SkillsKeyboardCanvasInner
        displayCategory={displayCategory}
        selectedSkillId={selectedSkillId}
        relatedSkillIds={relatedSkillIds}
        isFlipping={isFlipping}
        flipNonce={flipNonce}
        surfaceTone={surfaceTone}
        onEngageSkill={onEngageSkill}
        onClearInspection={onClearInspection}
        onFlipSwap={onFlipSwap}
        onFlipComplete={onFlipComplete}
      />
    </SkillsKeyboardErrorBoundary>
  )
}
