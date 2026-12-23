/**
 * WebGL capability tier, detected once per page.
 *
 * - `hardware`: a GPU-backed context — run the full 3D / shader scenes.
 * - `software`: WebGL works but is rasterised on the CPU (SwiftShader, WARP
 *   "Microsoft Basic Render Driver", llvmpipe…). Measured on the full page:
 *   ~12 fps average with multi-second long tasks, so callers use their
 *   existing non-WebGL fallbacks instead.
 * - `none`: no WebGL at all.
 *
 * This is a capability check (the context's own performance caveat and
 * renderer), never OS or browser sniffing.
 */
export type WebGLTier = 'hardware' | 'software' | 'none'

/** Renderer strings of CPU rasterisers. */
export const SOFTWARE_RENDERER_PATTERN =
  /swiftshader|llvmpipe|softpipe|software (?:rasterizer|renderer)|basic render driver|microsoft basic render|\bwarp\b|mesa offscreen|apple software renderer/i

type GLContext = WebGLRenderingContext | WebGL2RenderingContext

let cachedTier: WebGLTier | null = null

function getContext(
  canvas: HTMLCanvasElement,
  attributes?: WebGLContextAttributes,
): GLContext | null {
  for (const type of ['webgl2', 'webgl', 'experimental-webgl'] as const) {
    try {
      const gl = canvas.getContext(type, attributes) as GLContext | null
      if (gl) return gl
    } catch {
      // Try the next context type.
    }
  }
  return null
}

export function readRendererName(gl: GLContext): string {
  try {
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    const name = debug
      ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER)
    return typeof name === 'string' ? name : ''
  } catch {
    return ''
  }
}

function release(gl: GLContext | null): void {
  try {
    gl?.getExtension('WEBGL_lose_context')?.loseContext()
  } catch {
    // Best effort — the probe canvas is garbage-collected either way.
  }
}

export function classifyWebGL(
  createCanvas: () => HTMLCanvasElement = () => document.createElement('canvas'),
): WebGLTier {
  // Browsers that know their WebGL is software-backed refuse this context.
  const fast = getContext(createCanvas(), { failIfMajorPerformanceCaveat: true })
  if (fast) {
    const software = SOFTWARE_RENDERER_PATTERN.test(readRendererName(fast))
    release(fast)
    return software ? 'software' : 'hardware'
  }
  const any = getContext(createCanvas())
  release(any)
  return any ? 'software' : 'none'
}

export function detectWebGLTier(): WebGLTier {
  if (cachedTier) return cachedTier
  if (typeof document === 'undefined') return 'none'
  try {
    cachedTier = classifyWebGL()
  } catch {
    cachedTier = 'none'
  }
  return cachedTier
}

/** GPU-backed WebGL is available: run the full 3D / shader scenes. */
export function hasHardwareWebGL(): boolean {
  return detectWebGLTier() === 'hardware'
}

/** Test hook: forget the cached tier. */
export function resetWebGLTierForTests(): void {
  cachedTier = null
}
