/**
 * Test-only doubles for the book page painters (jsdom has no 2D canvas,
 * no image decoding and no font loading). Not imported by app code.
 */

/** Approximate Inter advance width (em) — slightly wide, so tests err toward overflow. */
const CHAR_EM = 0.56

export type CanvasOp =
  | { kind: 'paper' }
  | { kind: 'text'; text: string; x: number; y: number; width: number; size: number; clipped: boolean }
  | { kind: 'image'; image: unknown }
  | { kind: 'clip'; x: number; y: number; w: number; h: number }

function fontSize(font: string): number {
  const match = /(\d+(?:\.\d+)?)px/.exec(font)
  return match ? Number(match[1]) : 10
}

/** Width of `text` under `font` with the deterministic test metric. */
export function fakeTextWidth(text: string, font: string): number {
  return Array.from(text).length * fontSize(font) * CHAR_EM
}

export class FakeContext2D {
  font = '10px sans-serif'
  letterSpacing = '0px'
  fillStyle: unknown = '#000'
  strokeStyle: unknown = '#000'
  lineWidth = 1
  textBaseline = 'alphabetic'
  textAlign = 'left'
  globalAlpha = 1
  shadowColor = ''
  shadowBlur = 0
  shadowOffsetY = 0
  readonly ops: CanvasOp[] = []
  private clipDepth = 0
  private saved: number[] = []
  private pendingRect: { x: number; y: number; w: number; h: number } | null = null

  measureText(text: string) {
    return { width: fakeTextWidth(text, this.font) }
  }
  fillRect(x: number, y: number, w: number, h: number) {
    if (x === 0 && y === 0 && w === 1024 && h === 1408 && this.fillStyle === '#fcfaf6') {
      this.ops.push({ kind: 'paper' })
    }
  }
  fillText(text: string, x: number, y: number) {
    this.ops.push({
      kind: 'text',
      text,
      x,
      y,
      width: this.measureText(text).width,
      size: fontSize(this.font),
      clipped: this.clipDepth > 0,
    })
  }
  drawImage(image: unknown) {
    this.ops.push({ kind: 'image', image })
  }
  save() {
    this.saved.push(this.clipDepth)
  }
  restore() {
    this.clipDepth = this.saved.pop() ?? 0
  }
  rect(x: number, y: number, w: number, h: number) {
    this.pendingRect = { x, y, w, h }
  }
  clip() {
    this.clipDepth += 1
    if (this.pendingRect) this.ops.push({ kind: 'clip', ...this.pendingRect })
  }
  beginPath() {
    this.pendingRect = null
  }
  setTransform() {}
  createLinearGradient() {
    return { addColorStop() {} }
  }  createRadialGradient() {
    return { addColorStop() {} }
  }
  fill() {}
  stroke() {}
  strokeRect() {}
  moveTo() {}
  arcTo() {}
  arc() {}
  lineTo() {}
  setLineDash() {}
  closePath() {}

  /** Ops recorded since the most recent full-page paper fill. */
  lastPaint(): CanvasOp[] {
    let start = -1
    this.ops.forEach((op, i) => {
      if (op.kind === 'paper') start = i
    })
    return start < 0 ? [] : this.ops.slice(start + 1)
  }
}

/** Controllable stand-in for `Image`: tests decide when each request settles. */
export class FakeImage {
  static instances: FakeImage[] = []
  /** Sources the "browser" already has decoded: complete synchronously. */
  static cached = new Set<string>()
  /** Treat every source as cached (for requests whose URL the test does not know). */
  static cacheEverything = false

  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  decoding = 'auto'
  complete = false
  naturalWidth = 0
  naturalHeight = 0
  cancelled = false
  private source = ''

  constructor() {
    FakeImage.instances.push(this)
  }

  get src() {
    return this.source
  }
  set src(value: string) {
    this.source = value
    if (FakeImage.cacheEverything || FakeImage.cached.has(value)) this.markLoaded()
  }
  removeAttribute(name: string) {
    if (name === 'src') {
      this.source = ''
      this.cancelled = true
    }
  }

  private markLoaded() {
    this.complete = true
    this.naturalWidth = 1280
    this.naturalHeight = 720
  }

  /** Fire a successful load (as the network/decoder would). */
  load() {
    this.markLoaded()
    this.onload?.()
  }
  /** Fire a failed load. */
  fail() {
    this.complete = true
    this.onerror?.()
  }

  static bySrc(src: string): FakeImage {
    const found = FakeImage.instances.find((img) => img.src === src)
    if (!found) throw new Error(`No image requested for ${src}`)
    return found
  }
  static reset() {
    FakeImage.instances = []
    FakeImage.cached = new Set()
    FakeImage.cacheEverything = false
  }
}

/** Deferred promise for driving `document.fonts.load`. */
export function deferred() {
  let resolve!: () => void
  let reject!: (error: unknown) => void
  const promise = new Promise<void>((res, rej) => {
    resolve = res
    reject = rej
  })
  return { promise, resolve, reject }
}

/** Let queued promise callbacks run. */
export async function flushMicrotasks(): Promise<void> {
  for (let i = 0; i < 5; i += 1) await Promise.resolve()
}
