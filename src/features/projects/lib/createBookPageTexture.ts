import { CanvasTexture, SRGBColorSpace } from 'three'
import logoSrc from '../../../assets/rc-logo-white.svg'
import { commonContent, formatContent, projectsContent } from '../../../content'
import type { ProjectBookEntry, ProjectBookImage } from '../model/projectBookData'

const PAGE_COPY = projectsContent.page
const FIELDS = projectsContent.fields
const IMAGE_ROLE_LABELS = projectsContent.imageRoles

/** Layout units: every painter draws in this 1024 × 1408 page space. */
const PAGE_W = 1024
const PAGE_H = 1408
/**
 * Backing-store scale over the layout space. 1.25 → 1280 × 1760 textures:
 * sharper text when zoomed for ~56% more texture memory per page face.
 */
const TEXTURE_SCALE = 1.25
const FONT = 'Inter, "Helvetica Neue", Helvetica, Arial, sans-serif'
const PAPER = '#fcfaf6'
/** Secondary ink (labels, kicker, captions, notes) — darker than before for contrast on lit paper. */
const INK_MUTED = '#77705f'
/** Body copy ink. */
const INK_BODY = '#38342c'

type PaintNotify = () => void

function createPageCanvas(): {
  canvas: HTMLCanvasElement
  ctx: CanvasRenderingContext2D | null
} {
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(PAGE_W * TEXTURE_SCALE)
  canvas.height = Math.round(PAGE_H * TEXTURE_SCALE)
  const ctx = canvas.getContext('2d')
  ctx?.setTransform(TEXTURE_SCALE, 0, 0, TEXTURE_SCALE, 0, 0)
  return { canvas, ctx }
}

function paintPaper(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = PAPER
  ctx.fillRect(0, 0, PAGE_W, PAGE_H)
  const sheen = ctx.createLinearGradient(0, 0, PAGE_W, PAGE_H)
  sheen.addColorStop(0, 'rgba(255,255,255,0.4)')
  sheen.addColorStop(0.55, 'rgba(255,255,255,0)')
  sheen.addColorStop(1, 'rgba(30,28,24,0.04)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, PAGE_W, PAGE_H)
}

/* —— Shared text helpers —— */

/** Split one word wider than `maxWidth` into pieces that each fit. */
function breakWord(
  ctx: CanvasRenderingContext2D,
  word: string,
  maxWidth: number,
): string[] {
  const pieces: string[] = []
  let piece = ''
  for (const char of Array.from(word)) {
    const test = piece + char
    if (piece && ctx.measureText(test).width > maxWidth) {
      pieces.push(piece)
      piece = char
    } else {
      piece = test
    }
  }
  if (piece) pieces.push(piece)
  return pieces
}

/**
 * Break text into lines that fit `maxWidth`. Never truncates: a single word
 * wider than the measure (a long URL or identifier) is split across lines.
 */
export function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const test = line ? `${line} ${word}` : word
    if (ctx.measureText(test).width <= maxWidth) {
      line = test
      continue
    }
    if (line) lines.push(line)
    if (ctx.measureText(word).width <= maxWidth) {
      line = word
      continue
    }
    const pieces = breakWord(ctx, word, maxWidth)
    line = pieces.pop() ?? ''
    lines.push(...pieces)
  }
  if (line) lines.push(line)
  return lines
}

function setFont(
  ctx: CanvasRenderingContext2D,
  weight: number,
  size: number,
  letterSpacing = '0px',
  style = '',
) {
  ctx.font = `${style ? `${style} ` : ''}${weight} ${size}px ${FONT}`
  ctx.letterSpacing = letterSpacing
}

let canvasFontsReady: Promise<void> | null = null

/**
 * Resolve once the Inter faces used on book pages are loaded, so canvas text
 * is not painted (and measured) with a fallback font. Fonts are only requested
 * by canvas painters, so the browser would not load them on its own.
 */
export function ensureCanvasFonts(): Promise<void> {
  if (canvasFontsReady) return canvasFontsReady
  const fonts = typeof document !== 'undefined' ? document.fonts : undefined
  canvasFontsReady = fonts
    ? Promise.all(
        [400, 500, 600, 700].map((weight) => fonts.load(`${weight} 20px Inter`)),
      ).then(
        () => undefined,
        () => undefined,
      )
    : Promise.resolve()
  return canvasFontsReady
}

/* —— Left page: project visuals —— */

/** Supplied project illustrations are 16:9; slots use that ratio and draw images contained. */
const IMAGE_ASPECT = 16 / 9

/** Left page: spine is the canvas right edge, so the inner margin is wider. */
const VISUAL_PAGE = {
  outer: 64,
  spine: 136,
  top: 112,
  bottom: 104,
  gap: 24,
  radius: 14,
  captionGap: 16,
  captionSize: 14,
  footerHeight: 150,
  maxSupporting: 2,
  /** Single-image pages: a larger figure with a printed caption. */
  single: {
    /** Same outer edge as the page footer so the figure and number align. */
    outer: 64,
    spine: 124,
    /** Caption text stops short of the spine, where the page curls away. */
    descriptionSpineInset: 72,
    descriptionSize: 21,
    descriptionLineHeight: 31,
    descriptionGap: 12,
    /** Share of leftover height placed above the group (0.5 = centered). */
    bias: 0.42,
  },
} as const

export type VisualSlot = {
  image: ProjectBookImage
  x: number
  y: number
  w: number
  h: number
  /** Caption under supporting images, or under the single figure. */
  caption?: string
  /** Figure caption lines (single-image pages only). */
  description?: readonly string[]
}

/** Wrap measure used by the single-figure caption (falls back to a word count without canvas). */
export type MeasureLines = (text: string, maxWidth: number) => string[]

/**
 * One dominant cover across the page width, then up to two supporting images
 * (side by side, or one full width). The group is centered vertically above
 * the page footer so single-image projects stay balanced.
 */
export function layoutVisualSlots(
  images: readonly ProjectBookImage[],
  measure?: MeasureLines,
): VisualSlot[] {
  const [cover, ...rest] = images
  if (!cover) return []
  if (rest.length === 0) return [layoutSingleFigure(cover, measure)]
  const supporting = rest.slice(0, VISUAL_PAGE.maxSupporting)
  const { outer, spine, top, bottom, gap, captionGap, captionSize } = VISUAL_PAGE
  const contentW = PAGE_W - outer - spine
  const coverH = Math.round(contentW / IMAGE_ASPECT)
  const captionH = captionGap + captionSize

  const supportW =
    supporting.length > 1
      ? Math.floor((contentW - gap) / supporting.length)
      : contentW
  const supportH = Math.round(supportW / IMAGE_ASPECT)
  const groupH = supporting.length
    ? coverH + gap * 1.5 + supportH + captionH
    : coverH

  const areaBottom = PAGE_H - bottom - VISUAL_PAGE.footerHeight
  const startY = top + Math.max(0, Math.round((areaBottom - top - groupH) / 2))

  const slots: VisualSlot[] = [
    { image: cover, x: outer, y: startY, w: contentW, h: coverH },
  ]
  const rowY = startY + coverH + gap * 1.5
  supporting.forEach((image, index) => {
    slots.push({
      image,
      x: outer + index * (supportW + gap),
      y: rowY,
      w: supportW,
      h: supportH,
      caption: IMAGE_ROLE_LABELS[image.role],
    })
  })
  return slots
}

/**
 * One image only: a wider figure with its role label and the image
 * description printed underneath, so the page reads as an editorial figure
 * rather than a small picture floating in empty paper.
 */
function layoutSingleFigure(
  image: ProjectBookImage,
  measure?: MeasureLines,
): VisualSlot {
  const { top, bottom, captionGap, captionSize, footerHeight, single } = VISUAL_PAGE
  const w = PAGE_W - single.outer - single.spine
  const h = Math.round(w / IMAGE_ASPECT)
  const description = measure
    ? measure(image.alt, w - single.descriptionSpineInset)
    : []
  const captionH =
    captionGap +
    captionSize +
    (description.length
      ? single.descriptionGap + description.length * single.descriptionLineHeight
      : 0)
  const areaBottom = PAGE_H - bottom - footerHeight
  const leftover = Math.max(0, areaBottom - top - h - captionH)
  return {
    image,
    x: single.outer,
    y: top + Math.round(leftover * single.bias),
    w,
    h,
    caption: IMAGE_ROLE_LABELS[image.role],
    description,
  }
}

function drawImageSlot(
  ctx: CanvasRenderingContext2D,
  slot: VisualSlot,
  img: HTMLImageElement | undefined,
) {
  const { x, y, w, h } = slot
  const r = VISUAL_PAGE.radius

  // Soft drop shadow + neutral placeholder (visible until the image decodes).
  ctx.save()
  ctx.shadowColor = 'rgba(40, 32, 20, 0.16)'
  ctx.shadowBlur = 22
  ctx.shadowOffsetY = 8
  roundRect(ctx, x, y, w, h, r)
  ctx.fillStyle = '#e4dfd6'
  ctx.fill()
  ctx.restore()

  if (img && img.naturalWidth > 0) {
    // Contain, never crop: illustrations carry titles and diagram labels.
    const scale = Math.min(w / img.naturalWidth, h / img.naturalHeight)
    const dw = img.naturalWidth * scale
    const dh = img.naturalHeight * scale
    ctx.save()
    roundRect(ctx, x, y, w, h, r)
    ctx.clip()
    ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh)
    ctx.restore()
  }

  ctx.save()
  roundRect(ctx, x, y, w, h, r)
  ctx.strokeStyle = 'rgba(40, 36, 30, 0.12)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.restore()

  if (slot.caption) {
    setFont(ctx, 700, VISUAL_PAGE.captionSize, '0.14em')
    ctx.fillStyle = INK_MUTED
    ctx.textBaseline = 'top'
    ctx.fillText(slot.caption.toUpperCase(), x, y + h + VISUAL_PAGE.captionGap)
  }

  if (slot.description?.length) {
    const { single, captionGap, captionSize } = VISUAL_PAGE
    setFont(ctx, 400, single.descriptionSize)
    ctx.fillStyle = INK_BODY
    ctx.textBaseline = 'top'
    const startY = y + h + captionGap + captionSize + single.descriptionGap
    slot.description.forEach((line, i) =>
      ctx.fillText(line, x, startY + i * single.descriptionLineHeight),
    )
  }
}

function paintVisualFooter(ctx: CanvasRenderingContext2D, entry: ProjectBookEntry) {
  const x = VISUAL_PAGE.outer
  const baseline = PAGE_H - VISUAL_PAGE.bottom

  ctx.fillStyle = entry.accent
  ctx.fillRect(x, baseline - 112, 48, 3)

  ctx.textBaseline = 'alphabetic'
  setFont(ctx, 600, 84, '-0.03em')
  ctx.fillStyle = '#2a2620'
  ctx.fillText(entry.number, x, baseline)
  const numberW = ctx.measureText(entry.number).width

  setFont(ctx, 600, 24, '0.04em')
  ctx.fillStyle = '#9a9388'
  ctx.fillText(
    formatContent(PAGE_COPY.count, { total: entry.total }),
    x + numberW + 14,
    baseline,
  )
  ctx.letterSpacing = '0px'
}

function captionMeasure(ctx: CanvasRenderingContext2D): MeasureLines {
  return (text, maxWidth) => {
    setFont(ctx, 400, VISUAL_PAGE.single.descriptionSize)
    return wrapLines(ctx, text, maxWidth)
  }
}

/**
 * Left spread — project visuals. Paints immediately, then repaints as each
 * image and the page fonts arrive (in any order); every repaint draws all
 * images loaded so far, so the last one is complete. Aborting `signal`
 * (texture disposed) stops repaints, cancels pending image requests and
 * releases decoded images.
 */
export function createProjectVisualPageCanvas(
  entry: ProjectBookEntry,
  onPaint?: PaintNotify,
  signal?: AbortSignal,
): HTMLCanvasElement {
  const { canvas, ctx } = createPageCanvas()
  if (!ctx) return canvas

  // Caption wrapping depends on the loaded font, so layout is redone per paint.
  const measure = captionMeasure(ctx)
  const slots = layoutVisualSlots(entry.images)
  const loaded = new Map<string, HTMLImageElement>()
  const requests: HTMLImageElement[] = []
  let pending = slots.length + 1 // images + fonts

  const paint = () => {
    try {
      paintPaper(ctx)
      for (const slot of layoutVisualSlots(entry.images, measure))
        drawImageSlot(ctx, slot, loaded.get(slot.image.src))
      paintVisualFooter(ctx, entry)
    } catch {
      /* keep whatever was painted — never block the book on a decode error */
    }
  }

  const release = () => {
    loaded.clear()
    for (const img of requests) {
      img.onload = null
      img.onerror = null
    }
    requests.length = 0
  }

  const settle = () => {
    if (signal?.aborted) return
    paint()
    onPaint?.()
    pending -= 1
    // Decoded images are only needed for repaints; drop them once final.
    if (pending === 0) release()
  }

  signal?.addEventListener(
    'abort',
    () => {
      // Stop in-flight downloads (an empty src cancels the request).
      for (const img of requests) {
        if (!img.complete) img.removeAttribute('src')
      }
      release()
    },
    { once: true },
  )

  paint()

  for (const slot of slots) {
    if (signal?.aborted) break
    const img = new Image()
    img.decoding = 'async'
    requests.push(img)
    let done = false
    const finish = () => {
      if (done) return
      done = true
      img.onload = null
      img.onerror = null
      if (img.naturalWidth > 0) loaded.set(slot.image.src, img)
      settle()
    }
    img.onload = finish
    img.onerror = finish
    img.src = slot.image.src
    // Already decoded (memory cache): no load event is guaranteed to follow.
    if (img.complete && img.naturalWidth > 0) finish()
  }

  void ensureCanvasFonts().then(settle)

  return canvas
}

/* —— Right page: case study —— */

/**
 * Right page: spine is the canvas left edge. The page curls up near the
 * spine, so text keeps a wide inner margin (~16% of the page).
 */
export const DETAIL_PAGE = {
  spine: 168,
  outer: 52,
  top: 84,
  bottom: 80,
  /**
   * Base type scale — every current case study fits at this size, so spreads
   * share one typographic scale. Longer copy steps down until it fits.
   */
  baseScale: 1.08,
  minScale: 0.7,
  scaleStep: 0.03,
} as const

/** Content box of the case-study page, in layout units. */
export const DETAIL_CONTENT_BOX = {
  left: DETAIL_PAGE.spine,
  right: PAGE_W - DETAIL_PAGE.outer,
  top: DETAIL_PAGE.top,
  bottom: PAGE_H - DETAIL_PAGE.bottom,
} as const

type DetailExtent = { bottom: number; right: number }

/**
 * Paint (or only measure, when `draw` is false) the case study at a type
 * scale. Returns how far the content reaches down and right.
 */
function layoutDetailPage(
  ctx: CanvasRenderingContext2D,
  entry: ProjectBookEntry,
  s: number,
  draw: boolean,
): DetailExtent {
  const x = DETAIL_PAGE.spine
  const maxW = PAGE_W - DETAIL_PAGE.spine - DETAIL_PAGE.outer
  let y = DETAIL_PAGE.top
  let right: number = x
  ctx.textBaseline = 'top'

  const lines = (text: string, lineHeight: number, color: string, indent = 0) => {
    const wrapped = wrapLines(ctx, text, maxW - indent)
    for (const line of wrapped) {
      right = Math.max(right, x + indent + ctx.measureText(line).width)
    }
    if (draw) {
      ctx.fillStyle = color
      wrapped.forEach((line, i) => ctx.fillText(line, x + indent, y + i * lineHeight))
    }
    y += wrapped.length * lineHeight
  }

  const label = (text: string) => {
    setFont(ctx, 700, 15 * s, '0.14em')
    lines(text.toUpperCase(), 21 * s, INK_MUTED)
    y += 11 * s
  }

  setFont(ctx, 700, 15 * s, '0.14em')
  lines(
    formatContent(PAGE_COPY.kicker, {
      number: entry.number,
      category: entry.category,
    }).toUpperCase(),
    22 * s,
    INK_MUTED,
  )
  y += 28 * s

  setFont(ctx, 700, 52 * s, '-0.02em')
  lines(entry.title, 58 * s, '#15130f')
  y += 10 * s

  setFont(ctx, 600, 25 * s, '-0.005em')
  lines(entry.subtitle, 33 * s, entry.accent)
  y += 22 * s

  if (draw) {
    ctx.fillStyle = entry.accent
    ctx.fillRect(x, y, 56 * s, 3 * s)
  }
  y += 3 * s + 26 * s

  setFont(ctx, 400, 25 * s)
  lines(entry.overview, 36 * s, INK_BODY)
  y += 30 * s

  label(FIELDS.role)
  setFont(ctx, 500, 24 * s)
  lines(entry.role, 34 * s, '#221f19')
  y += 28 * s

  if (entry.challenge) {
    label(FIELDS.challenge)
    setFont(ctx, 400, 24 * s)
    lines(entry.challenge, 34 * s, INK_BODY)
    y += 28 * s
  }

  if (entry.contributions.length) {
    label(FIELDS.contributions)
    setFont(ctx, 400, 23 * s)
    const indent = 26 * s
    entry.contributions.forEach((item, index) => {
      if (draw) {
        ctx.fillStyle = entry.accent
        ctx.fillRect(x, y + 12 * s, 7 * s, 7 * s)
      }
      setFont(ctx, 400, 23 * s)
      lines(item, 32 * s, '#221f19', indent)
      if (index < entry.contributions.length - 1) y += 9 * s
    })
    y += 28 * s
  }

  if (entry.technologies.length) {
    label(FIELDS.technologies)
    setFont(ctx, 500, 19 * s, '0.01em')
    const chipH = 38 * s
    const padX = 16 * s
    const gapX = 10 * s
    const gapY = 10 * s
    const chipLineH = 24 * s
    let cx = x
    let rowY = y
    let rowH = chipH
    for (const tech of entry.technologies) {
      // A label wider than the column wraps inside a taller chip.
      const label = wrapLines(ctx, tech, maxW - padX * 2)
      const textW = Math.max(...label.map((line) => ctx.measureText(line).width))
      const w = textW + padX * 2
      const h = Math.max(chipH, label.length * chipLineH + (chipH - chipLineH))
      if (cx > x && cx + w > x + maxW) {
        cx = x
        rowY += rowH + gapY
        rowH = chipH
      }
      rowH = Math.max(rowH, h)
      right = Math.max(right, cx + w)
      if (draw) {
        roundRect(ctx, cx, rowY, w, h, chipH / 2)
        ctx.strokeStyle = 'rgba(40, 36, 30, 0.3)'
        ctx.lineWidth = 1.5
        ctx.stroke()
        ctx.fillStyle = '#221f19'
        ctx.textBaseline = 'middle'
        const firstY = rowY + h / 2 - ((label.length - 1) * chipLineH) / 2 + 1
        label.forEach((line, i) => ctx.fillText(line, cx + padX, firstY + i * chipLineH))
        ctx.textBaseline = 'top'
      }
      cx += w + gapX
    }
    y = rowY + rowH + 26 * s
  }

  if (entry.confidentiality) {
    setFont(ctx, 400, 18 * s, '0px', 'italic')
    lines(entry.confidentiality, 26 * s, INK_MUTED)
  }

  ctx.letterSpacing = '0px'
  ctx.textBaseline = 'alphabetic'
  return { bottom: y, right }
}

export type DetailPageFit = {
  /** Type scale used for painting. */
  scale: number
  /** True when the content stays inside DETAIL_CONTENT_BOX at `scale`. */
  fits: boolean
  bottom: number
  right: number
}

function extentFits(extent: DetailExtent): boolean {
  return (
    extent.bottom <= DETAIL_CONTENT_BOX.bottom &&
    extent.right <= DETAIL_CONTENT_BOX.right + 0.5
  )
}

/**
 * Largest type scale (base → min, fixed steps) at which the case study fits.
 * Copy that fits at the base scale keeps it; longer copy shrinks slightly.
 * Content that does not fit even at the minimum scale reports `fits: false`
 * and is painted at the minimum scale, clipped to the page content box.
 */
export function detailPageScale(
  ctx: CanvasRenderingContext2D,
  entry: ProjectBookEntry,
): DetailPageFit {
  let scale: number = DETAIL_PAGE.baseScale
  let extent = layoutDetailPage(ctx, entry, scale, false)
  while (!extentFits(extent) && scale > DETAIL_PAGE.minScale) {
    // Fixed steps, with the last one landing exactly on the minimum.
    scale = Math.max(
      DETAIL_PAGE.minScale,
      Math.round((scale - DETAIL_PAGE.scaleStep) * 100) / 100,
    )
    extent = layoutDetailPage(ctx, entry, scale, false)
  }
  return { scale, fits: extentFits(extent), ...extent }
}

function warnOverflow(message: string) {
  if (import.meta.env.DEV) console.warn(`[projects-book] ${message}`)
}

/** Paint the case study; oversized copy is clipped to the content box, never past it. */
function paintDetailPage(ctx: CanvasRenderingContext2D, entry: ProjectBookEntry) {
  paintPaper(ctx)
  const fit = detailPageScale(ctx, entry)
  if (fit.fits) {
    layoutDetailPage(ctx, entry, fit.scale, true)
    return fit
  }
  warnOverflow(
    `"${entry.id}" case study does not fit its page at the minimum type scale; ` +
      'shorten the copy. The page is clipped; the full text stays in the accessible summary.',
  )
  const box = DETAIL_CONTENT_BOX
  ctx.save()
  ctx.beginPath()
  ctx.rect(box.left, box.top, box.right - box.left, box.bottom - box.top)
  ctx.clip()
  layoutDetailPage(ctx, entry, fit.scale, true)
  ctx.restore()
  return fit
}

/** Right spread — structured case study. Repaints once page fonts load. */
export function createProjectDetailPageCanvas(
  entry: ProjectBookEntry,
  onPaint?: PaintNotify,
  signal?: AbortSignal,
): HTMLCanvasElement {
  const { canvas, ctx } = createPageCanvas()
  if (!ctx) return canvas

  paintDetailPage(ctx, entry)
  void ensureCanvasFonts().then(() => {
    if (signal?.aborted) return
    paintDetailPage(ctx, entry)
    onPaint?.()
  })

  return canvas
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

export function createCoverCanvas(
  args: { title: string; years: string },
  onPaint?: PaintNotify,
  signal?: AbortSignal,
): HTMLCanvasElement {
  const { canvas, ctx } = createPageCanvas()
  if (!ctx) return canvas

  const bg = ctx.createLinearGradient(0, 0, PAGE_W, PAGE_H)
  bg.addColorStop(0, '#2a2c30')
  bg.addColorStop(0.45, '#1a1c1f')
  bg.addColorStop(1, '#0e0f11')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, PAGE_W, PAGE_H)

  ctx.fillStyle = 'rgba(255,255,255,0.03)'
  ctx.fillRect(0, 0, PAGE_W, PAGE_H * 0.35)

  ctx.strokeStyle = 'rgba(198,204,214,0.22)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(64, 64, PAGE_W - 128, PAGE_H - 128)

  const logo = new Image()
  logo.decoding = 'async'
  let logoDone = false
  const drawLogo = () => {
    // A cached logo is drawn synchronously; its load event must not draw it
    // a second time (the translucent logo would darken).
    if (logoDone || signal?.aborted) return
    logoDone = true
    logo.onload = null
    logo.onerror = null
    try {
      const lw = 200
      const lh = (logo.naturalHeight / Math.max(1, logo.naturalWidth)) * lw
      ctx.save()
      ctx.globalAlpha = 0.72
      ctx.drawImage(logo, (PAGE_W - lw) / 2, PAGE_H * 0.3 - lh / 2, lw, lh)
      ctx.restore()
    } catch {
      /* ignore */
    }
    onPaint?.()
  }
  logo.onload = drawLogo
  logo.onerror = () => {
    if (logoDone || signal?.aborted) return
    logoDone = true
    onPaint?.()
  }
  logo.src = logoSrc
  if (logo.complete && logo.naturalWidth > 0) drawLogo()

  ctx.textAlign = 'center'
  ctx.fillStyle = 'rgba(220,224,230,0.9)'
  ctx.font = `600 36px ${FONT}`
  ctx.fillText(args.title, PAGE_W / 2, PAGE_H * 0.58)

  ctx.fillStyle = 'rgba(170,176,186,0.55)'
  ctx.font = `500 24px ${FONT}`
  ctx.fillText(args.years, PAGE_W / 2, PAGE_H * 0.64)
  ctx.textAlign = 'left'

  return canvas
}

/** Plain charcoal back board for the final sheet. */
export function createBackCoverCanvas(onPaint?: PaintNotify): HTMLCanvasElement {
  const { canvas, ctx } = createPageCanvas()
  if (!ctx) return canvas

  const bg = ctx.createLinearGradient(0, 0, PAGE_W, PAGE_H)
  bg.addColorStop(0, '#22252a')
  bg.addColorStop(1, '#0c0d10')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, PAGE_W, PAGE_H)
  ctx.strokeStyle = 'rgba(198,204,214,0.16)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(64, 64, PAGE_W - 128, PAGE_H - 128)
  ctx.fillStyle = 'rgba(180,186,196,0.45)'
  ctx.font = `500 22px ${FONT}`
  ctx.textAlign = 'center'
  ctx.fillText(commonContent.brand.monogram, PAGE_W / 2, PAGE_H * 0.52)
  ctx.textAlign = 'left'
  onPaint?.()
  return canvas
}

/** Build a CanvasTexture from a painted face canvas. */
export function canvasToTexture(canvas: HTMLCanvasElement): CanvasTexture {
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  // Pages are viewed at a steep tilt; WebGL clamps to the GPU maximum.
  map.anisotropy = 8
  map.needsUpdate = true
  return map
}

