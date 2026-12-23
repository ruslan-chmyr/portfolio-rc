import { useEffect, useRef } from 'react'
import { useThree } from '@react-three/fiber'

/** Never hold the book's first frame longer than this on a stalled compile. */
export const BOOK_PROGRAM_WARMUP_TIMEOUT_MS = 1200

type WarmupRenderer = {
  compileAsync?: (scene: object, camera: object) => Promise<unknown>
}

/**
 * Compile the book's shader programs off the main thread before its first
 * frame. The book mounts mid-way through the Experience → Projects wipe; a
 * synchronous first-render compile there blocked the main thread for
 * 70–135ms (M1, Metal — slower on D3D11), freezing the scrubbed flight.
 * `compileAsync` uses KHR_parallel_shader_compile where available, so the
 * flight keeps moving while the GPU process compiles.
 *
 * Rendered last inside the scene's Suspense boundary, so it runs once the
 * book's meshes, materials and page textures exist.
 */
export function BookProgramWarmup({ onReady }: { onReady: () => void }) {
  const gl = useThree((state) => state.gl) as unknown as WarmupRenderer
  const scene = useThree((state) => state.scene)
  const camera = useThree((state) => state.camera)
  const onReadyRef = useRef(onReady)

  useEffect(() => {
    onReadyRef.current = onReady
  }, [onReady])

  useEffect(() => {
    let done = false
    const finish = () => {
      if (done) return
      done = true
      onReadyRef.current()
    }
    const timeout = window.setTimeout(finish, BOOK_PROGRAM_WARMUP_TIMEOUT_MS)
    try {
      const pending = gl.compileAsync?.(scene, camera)
      if (pending) pending.then(finish, finish)
      else finish()
    } catch {
      finish()
    }
    return () => {
      done = true
      window.clearTimeout(timeout)
    }
  }, [gl, scene, camera])

  return null
}
