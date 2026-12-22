// @vitest-environment jsdom
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const three = vi.hoisted(() => ({
  state: {
    gl: {} as { compileAsync?: (scene: object, camera: object) => Promise<unknown> },
    scene: { type: 'Scene' },
    camera: { type: 'Camera' },
  },
}))

vi.mock('@react-three/fiber', () => ({
  useThree: (select: (state: typeof three.state) => unknown) => select(three.state),
}))

const { BookProgramWarmup, BOOK_PROGRAM_WARMUP_TIMEOUT_MS } = await import('./BookProgramWarmup')

let host: HTMLDivElement
let root: Root

beforeEach(() => {
  vi.useFakeTimers()
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
  vi.useRealTimers()
})

function mount(onReady: () => void) {
  act(() => root.render(createElement(BookProgramWarmup, { onReady })))
}

describe('BookProgramWarmup', () => {
  it('compiles the scene asynchronously and reports ready once', async () => {
    let resolve!: () => void
    const compileAsync = vi.fn(() => new Promise<void>((r) => (resolve = r)))
    three.state.gl = { compileAsync }
    const onReady = vi.fn()
    mount(onReady)

    expect(compileAsync).toHaveBeenCalledWith(three.state.scene, three.state.camera)
    expect(onReady).not.toHaveBeenCalled()

    await act(async () => resolve())
    expect(onReady).toHaveBeenCalledTimes(1)

    act(() => vi.advanceTimersByTime(BOOK_PROGRAM_WARMUP_TIMEOUT_MS))
    expect(onReady).toHaveBeenCalledTimes(1)
  })

  it('never holds the first frame past the timeout', () => {
    three.state.gl = { compileAsync: vi.fn(() => new Promise<void>(() => {})) }
    const onReady = vi.fn()
    mount(onReady)
    act(() => vi.advanceTimersByTime(BOOK_PROGRAM_WARMUP_TIMEOUT_MS - 1))
    expect(onReady).not.toHaveBeenCalled()
    act(() => vi.advanceTimersByTime(1))
    expect(onReady).toHaveBeenCalledTimes(1)
  })

  it('is ready at once when the renderer cannot compile ahead or fails', async () => {
    three.state.gl = {}
    const plain = vi.fn()
    mount(plain)
    expect(plain).toHaveBeenCalledTimes(1)

    act(() => root.unmount())
    root = createRoot(host)
    three.state.gl = { compileAsync: vi.fn(() => Promise.reject(new Error('lost'))) }
    const failed = vi.fn()
    mount(failed)
    await act(async () => {})
    expect(failed).toHaveBeenCalledTimes(1)
  })

  it('does not report after unmount', async () => {
    let resolve!: () => void
    three.state.gl = { compileAsync: vi.fn(() => new Promise<void>((r) => (resolve = r))) }
    const onReady = vi.fn()
    mount(onReady)
    act(() => root.unmount())
    root = createRoot(host)
    await act(async () => resolve())
    act(() => vi.advanceTimersByTime(BOOK_PROGRAM_WARMUP_TIMEOUT_MS))
    expect(onReady).not.toHaveBeenCalled()
  })
})
