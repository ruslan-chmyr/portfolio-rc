/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { PROJECT_BOOK_ENTRIES, type ProjectBookEntry } from '../model/projectBookData'
import {
  deferred,
  FakeContext2D,
  FakeImage,
  flushMicrotasks,
  type CanvasOp,
} from './bookCanvasTestUtils'

type PainterModule = typeof import('./createBookPageTexture')
type CacheModule = typeof import('./sheetFaceTexture')

const ANGELBE = PROJECT_BOOK_ENTRIES.find((e) => e.id === 'angelbe')!
const SRCS = ANGELBE.images.map((image) => image.src)

let contexts: WeakMap<HTMLCanvasElement, FakeContext2D>
let fonts: ReturnType<typeof deferred>
let painter: PainterModule

const ctxOf = (canvas: HTMLCanvasElement) => {
  const ctx = contexts.get(canvas)
  if (!ctx) throw new Error('canvas has no context')
  return ctx
}
const imagesIn = (ops: CanvasOp[]) =>
  ops.filter((op): op is Extract<CanvasOp, { kind: 'image' }> => op.kind === 'image')
    .map((op) => (op.image as FakeImage).src)

beforeEach(async () => {
  vi.resetModules()
  FakeImage.reset()
  vi.stubGlobal('Image', FakeImage)
  contexts = new WeakMap()
  HTMLCanvasElement.prototype.getContext = function getContext(this: HTMLCanvasElement) {
    let ctx = contexts.get(this)
    if (!ctx) {
      ctx = new FakeContext2D()
      contexts.set(this, ctx)
    }
    return ctx
  } as unknown as typeof HTMLCanvasElement.prototype.getContext
  fonts = deferred()
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { load: vi.fn(() => fonts.promise) },
  })
  // Fresh module per test: the font-ready promise is memoized at module level.
  painter = await import('./createBookPageTexture')
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('createProjectVisualPageCanvas — async completion order', () => {
  it('fonts before images: repaints per arrival and ends with every image', async () => {
    const onPaint = vi.fn()
    const canvas = painter.createProjectVisualPageCanvas(ANGELBE, onPaint)
    fonts.resolve()
    await flushMicrotasks()
    expect(onPaint).toHaveBeenCalledTimes(1)
    for (const src of SRCS) FakeImage.bySrc(src).load()
    expect(onPaint).toHaveBeenCalledTimes(1 + SRCS.length)
    expect(imagesIn(ctxOf(canvas).lastPaint()).sort()).toEqual([...SRCS].sort())
  })

  it('images before fonts: the font repaint keeps every loaded image', async () => {
    const onPaint = vi.fn()
    const canvas = painter.createProjectVisualPageCanvas(ANGELBE, onPaint)
    for (const src of SRCS) FakeImage.bySrc(src).load()
    expect(onPaint).toHaveBeenCalledTimes(SRCS.length)
    fonts.resolve()
    await flushMicrotasks()
    expect(onPaint).toHaveBeenCalledTimes(SRCS.length + 1)
    expect(imagesIn(ctxOf(canvas).lastPaint()).sort()).toEqual([...SRCS].sort())
  })

  it('images completing out of order all reach the final paint', async () => {
    const canvas = painter.createProjectVisualPageCanvas(ANGELBE)
    FakeImage.bySrc(SRCS[2]!).load()
    fonts.resolve()
    await flushMicrotasks()
    FakeImage.bySrc(SRCS[0]!).load()
    FakeImage.bySrc(SRCS[1]!).load()
    expect(imagesIn(ctxOf(canvas).lastPaint()).sort()).toEqual([...SRCS].sort())
  })

  it('cached images settle synchronously and once, even if a load event follows', async () => {
    for (const src of SRCS) FakeImage.cached.add(src)
    const onPaint = vi.fn()
    const canvas = painter.createProjectVisualPageCanvas(ANGELBE, onPaint)
    expect(onPaint).toHaveBeenCalledTimes(SRCS.length)
    // A late load event must not settle the same image twice.
    for (const img of FakeImage.instances) img.onload?.()
    fonts.resolve()
    await flushMicrotasks()
    expect(onPaint).toHaveBeenCalledTimes(SRCS.length + 1)
    expect(imagesIn(ctxOf(canvas).lastPaint()).sort()).toEqual([...SRCS].sort())
  })

  it('a failed image leaves a placeholder and keeps the others', async () => {
    const onPaint = vi.fn()
    const canvas = painter.createProjectVisualPageCanvas(ANGELBE, onPaint)
    FakeImage.bySrc(SRCS[0]!).load()
    FakeImage.bySrc(SRCS[1]!).fail()
    FakeImage.bySrc(SRCS[2]!).load()
    fonts.resolve()
    await flushMicrotasks()
    expect(onPaint).toHaveBeenCalledTimes(SRCS.length + 1)
    expect(imagesIn(ctxOf(canvas).lastPaint()).sort()).toEqual([SRCS[0], SRCS[2]].sort())
  })

  it('a font loading failure still produces the final paint', async () => {
    const onPaint = vi.fn()
    const canvas = painter.createProjectVisualPageCanvas(ANGELBE, onPaint)
    for (const src of SRCS) FakeImage.bySrc(src).load()
    fonts.reject(new Error('network'))
    await flushMicrotasks()
    expect(onPaint).toHaveBeenCalledTimes(SRCS.length + 1)
    expect(imagesIn(ctxOf(canvas).lastPaint()).sort()).toEqual([...SRCS].sort())
  })

  it('releases image handlers once everything has settled', async () => {
    painter.createProjectVisualPageCanvas(ANGELBE)
    for (const src of SRCS) FakeImage.bySrc(src).load()
    fonts.resolve()
    await flushMicrotasks()
    for (const img of FakeImage.instances) {
      expect(img.onload).toBeNull()
      expect(img.onerror).toBeNull()
    }
  })

  it('abort while pending: no further paints or notifications, requests cancelled', async () => {
    const onPaint = vi.fn()
    const controller = new AbortController()
    const canvas = painter.createProjectVisualPageCanvas(ANGELBE, onPaint, controller.signal)
    const [first, second, third] = SRCS.map((src) => FakeImage.bySrc(src))
    first!.load()
    const opsAtAbort = ctxOf(canvas).ops.length
    controller.abort()

    expect(second!.cancelled).toBe(true)
    expect(third!.cancelled).toBe(true)
    expect(second!.onload).toBeNull()

    second!.load()
    fonts.resolve()
    await flushMicrotasks()
    expect(onPaint).toHaveBeenCalledTimes(1)
    expect(ctxOf(canvas).ops.length).toBe(opsAtAbort)
  })
})

describe('createProjectDetailPageCanvas', () => {
  const box = () => painter.DETAIL_CONTENT_BOX

  it('repaints and notifies once fonts load', async () => {
    const onPaint = vi.fn()
    painter.createProjectDetailPageCanvas(ANGELBE, onPaint)
    expect(onPaint).not.toHaveBeenCalled()
    fonts.resolve()
    await flushMicrotasks()
    expect(onPaint).toHaveBeenCalledTimes(1)
  })

  it('does not repaint after abort', async () => {
    const onPaint = vi.fn()
    const controller = new AbortController()
    const canvas = painter.createProjectDetailPageCanvas(ANGELBE, onPaint, controller.signal)
    const ops = ctxOf(canvas).ops.length
    controller.abort()
    fonts.resolve()
    await flushMicrotasks()
    expect(onPaint).not.toHaveBeenCalled()
    expect(ctxOf(canvas).ops.length).toBe(ops)
  })

  it('paints fitting copy without clipping, inside the content box', () => {
    const canvas = painter.createProjectDetailPageCanvas(ANGELBE)
    const paint = ctxOf(canvas).lastPaint()
    expect(paint.some((op) => op.kind === 'clip')).toBe(false)
    for (const op of paint) {
      if (op.kind !== 'text') continue
      expect(op.x + op.width).toBeLessThanOrEqual(box().right + 0.5)
      expect(op.y).toBeLessThan(box().bottom)
    }
  })

  it('clips oversized copy to the content box and warns', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const huge: ProjectBookEntry = { ...ANGELBE, overview: `${ANGELBE.overview} `.repeat(30) }
    const canvas = painter.createProjectDetailPageCanvas(huge)
    const paint = ctxOf(canvas).lastPaint()
    const clip = paint.find((op) => op.kind === 'clip')
    expect(clip).toEqual({
      kind: 'clip',
      x: box().left,
      y: box().top,
      w: box().right - box().left,
      h: box().bottom - box().top,
    })
    const texts = paint.filter((op) => op.kind === 'text')
    expect(texts.length).toBeGreaterThan(0)
    expect(texts.every((op) => op.clipped)).toBe(true)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"angelbe"'))
    warn.mockRestore()
  })
})

describe('createCoverCanvas', () => {
  it('draws a cached logo once, even when its load event fires afterwards', () => {
    FakeImage.cacheEverything = true
    const canvas = painter.createCoverCanvas({ title: 'T', label: 'L', name: 'N', note: 'C' })
    FakeImage.instances[0]!.onload?.()
    expect(imagesIn(ctxOf(canvas).ops)).toHaveLength(1)
  })
})

describe('sheet face texture cache — disposal while painting', () => {
  let cache: CacheModule

  beforeEach(async () => {
    cache = await import('./sheetFaceTexture')
  })

  afterEach(() => {
    cache.clearSheetFaceTextureCache()
  })

  it('stops updating a released texture and cancels its pending images', async () => {
    const face = { kind: 'visual', entry: ANGELBE } as const
    const listener = vi.fn()
    const texture = cache.createSheetFaceTexture(face, listener)
    const [first, second] = SRCS.map((src) => FakeImage.bySrc(src))
    const created = listener.mock.calls.length
    first!.load()
    expect(listener).toHaveBeenCalledTimes(created + 1)
    const version = texture.version

    cache.releaseSheetFaceTexture(cache.sheetFaceCacheKey(face), listener)
    expect(second!.cancelled).toBe(true)

    second!.load()
    fonts.resolve()
    await flushMicrotasks()
    expect(texture.version).toBe(version)
    expect(listener).toHaveBeenCalledTimes(created + 1)
  })

  it('clearing the cache aborts pending work for every texture', async () => {
    const face = { kind: 'detail', entry: ANGELBE } as const
    const listener = vi.fn()
    const texture = cache.createSheetFaceTexture(face, listener)
    const created = listener.mock.calls.length
    const version = texture.version
    cache.clearSheetFaceTextureCache()
    fonts.resolve()
    await flushMicrotasks()
    expect(texture.version).toBe(version)
    expect(listener).toHaveBeenCalledTimes(created)
  })

  it('a live texture is flagged for upload on each repaint', async () => {
    const face = { kind: 'detail', entry: ANGELBE } as const
    const listener = vi.fn()
    const texture = cache.createSheetFaceTexture(face, listener)
    const created = listener.mock.calls.length
    const version = texture.version
    fonts.resolve()
    await flushMicrotasks()
    expect(texture.version).toBe(version + 1)
    expect(listener).toHaveBeenCalledTimes(created + 1)
  })
})
