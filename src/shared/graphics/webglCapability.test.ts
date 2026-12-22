// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  SOFTWARE_RENDERER_PATTERN,
  classifyWebGL,
  detectWebGLTier,
  resetWebGLTierForTests,
} from './webglCapability'

type FakeOptions = {
  /** Renderer reported by the context, or null for no WebGL at all. */
  renderer: string | null
  /** The browser refuses `failIfMajorPerformanceCaveat` contexts. */
  caveat?: boolean
  debugExtension?: boolean
}

function fakeCanvasFactory({ renderer, caveat = false, debugExtension = true }: FakeOptions) {
  const loseContext = vi.fn()
  const create = () =>
    ({
      getContext: (_type: string, attributes?: WebGLContextAttributes) => {
        if (renderer === null) return null
        if (caveat && attributes?.failIfMajorPerformanceCaveat) return null
        return {
          RENDERER: 0x1f01,
          getExtension: (name: string) => {
            if (name === 'WEBGL_lose_context') return { loseContext }
            if (name === 'WEBGL_debug_renderer_info' && debugExtension) {
              return { UNMASKED_RENDERER_WEBGL: 0x9246 }
            }
            return null
          },
          getParameter: (param: number) =>
            param === 0x9246 || param === 0x1f01 ? renderer : null,
        }
      },
    }) as unknown as HTMLCanvasElement
  return { create, loseContext }
}

afterEach(() => {
  resetWebGLTierForTests()
  vi.restoreAllMocks()
})

describe('classifyWebGL', () => {
  it('keeps GPU renderers on the full 3D path', () => {
    for (const renderer of [
      'ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)',
      'ANGLE (NVIDIA, NVIDIA GeForce RTX 3060 Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'ANGLE (AMD, AMD Radeon(TM) Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'Mali-G78',
      'Apple GPU',
    ]) {
      const { create, loseContext } = fakeCanvasFactory({ renderer })
      expect(classifyWebGL(create), renderer).toBe('hardware')
      expect(loseContext).toHaveBeenCalled()
    }
  })

  it('detects CPU rasterisers by renderer name', () => {
    for (const renderer of [
      'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (LLVM 10.0.0) (0x0000C0DE)), SwiftShader driver)',
      'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11)',
      'llvmpipe (LLVM 15.0.7, 256 bits)',
      'Mesa Offscreen',
      'Apple Software Renderer',
    ]) {
      expect(SOFTWARE_RENDERER_PATTERN.test(renderer), renderer).toBe(true)
      expect(classifyWebGL(fakeCanvasFactory({ renderer }).create), renderer).toBe('software')
    }
  })

  it('treats a performance-caveat refusal as software WebGL', () => {
    const { create } = fakeCanvasFactory({ renderer: 'Generic Renderer', caveat: true })
    expect(classifyWebGL(create)).toBe('software')
  })

  it('falls back to the masked renderer string without the debug extension', () => {
    const { create } = fakeCanvasFactory({ renderer: 'llvmpipe', debugExtension: false })
    expect(classifyWebGL(create)).toBe('software')
  })

  it('reports no WebGL when no context can be created', () => {
    expect(classifyWebGL(fakeCanvasFactory({ renderer: null }).create)).toBe('none')
  })
})

describe('detectWebGLTier', () => {
  it('probes once per page', () => {
    const { create } = fakeCanvasFactory({ renderer: 'Apple GPU' })
    const spy = vi.spyOn(document, 'createElement').mockImplementation(create as never)
    expect(detectWebGLTier()).toBe('hardware')
    expect(detectWebGLTier()).toBe('hardware')
    expect(spy).toHaveBeenCalledTimes(1)
  })
})
