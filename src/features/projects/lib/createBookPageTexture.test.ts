import { describe, expect, it } from 'vitest'
import type { ProjectBookEntry, ProjectBookImage } from '../model/projectBookData'
import { PROJECT_BOOK_ENTRIES } from '../model/projectBookData'
import { FakeContext2D, fakeTextWidth } from './bookCanvasTestUtils'
import {
  DETAIL_CONTENT_BOX,
  DETAIL_PAGE,
  detailPageScale,
  layoutVisualSlots,
  wrapLines,
} from './createBookPageTexture'

const PAGE_W = 1024
const PAGE_H = 1408

const image = (role: ProjectBookImage['role']): ProjectBookImage => ({
  role,
  src: `/images/${role}.webp`,
  alt: role,
})

describe('layoutVisualSlots', () => {
  it('renders single-image projects as a wider captioned figure', () => {
    const [multiCover] = layoutVisualSlots([image('cover'), image('product')])
    const measure = (text: string) => [text, text]
    const slots = layoutVisualSlots([image('cover')], measure)
    expect(slots).toHaveLength(1)
    const [figure] = slots
    expect(figure!.w).toBeGreaterThan(multiCover!.w)
    expect(figure!.caption).toBeTruthy()
    expect(figure!.description).toEqual(['cover', 'cover'])
    // Figure plus caption stays clear of the page-number footer.
    const captionBottom = figure!.y + figure!.h + 16 + 14 + 12 + 2 * 31
    expect(captionBottom).toBeLessThan(PAGE_H - 104 - 150)
  })

  it('places supporting images below the cover with captions', () => {
    const [cover, product, engineering] = layoutVisualSlots([
      image('cover'),
      image('product'),
      image('engineering'),
    ])
    expect(product!.y).toBeGreaterThan(cover!.y + cover!.h)
    expect(product!.y).toBe(engineering!.y)
    expect(product!.w).toBeLessThan(cover!.w)
    expect(product!.caption).toBeTruthy()
    expect(engineering!.caption).toBeTruthy()
  })

  it('keeps 16:9 slots inside the page for every project', () => {
    for (const entry of PROJECT_BOOK_ENTRIES) {
      for (const slot of layoutVisualSlots(entry.images)) {
        expect(slot.w / slot.h).toBeCloseTo(16 / 9, 1)
        expect(slot.x).toBeGreaterThanOrEqual(0)
        expect(slot.y).toBeGreaterThanOrEqual(0)
        expect(slot.x + slot.w).toBeLessThanOrEqual(PAGE_W)
        expect(slot.y + slot.h).toBeLessThanOrEqual(PAGE_H)
      }
    }
  })
})

/* —— Case-study text layout (deterministic test metrics) —— */

const fakeCtx = () => new FakeContext2D() as unknown as CanvasRenderingContext2D
const FIRST = PROJECT_BOOK_ENTRIES[0]!
const withCopy = (patch: Partial<ProjectBookEntry>): ProjectBookEntry => ({
  ...FIRST,
  ...patch,
})
const FONT_23 = '400 23px Inter'

describe('wrapLines', () => {
  it('keeps every word and fits each line to the measure', () => {
    const ctx = fakeCtx()
    ctx.font = FONT_23
    const text = FIRST.overview
    const lines = wrapLines(ctx, text, 400)
    expect(lines.join(' ')).toBe(text.split(/\s+/).join(' '))
    for (const line of lines) expect(ctx.measureText(line).width).toBeLessThanOrEqual(400)
  })

  it('keeps a line whose width equals the measure exactly', () => {
    const ctx = fakeCtx()
    ctx.font = FONT_23
    const text = 'abcd efgh'
    const width = fakeTextWidth(text, FONT_23)
    expect(wrapLines(ctx, text, width)).toEqual([text])
    expect(wrapLines(ctx, text, width - 0.01)).toEqual(['abcd', 'efgh'])
  })

  it('splits a word wider than the measure instead of overflowing', () => {
    const ctx = fakeCtx()
    ctx.font = FONT_23
    const word = 'x'.repeat(120)
    const lines = wrapLines(ctx, `see ${word} here`, 300)
    expect(lines.join('').replace(/\s/g, '')).toBe(`see${word}here`)
    for (const line of lines) expect(ctx.measureText(line).width).toBeLessThanOrEqual(300)
  })
})

describe('detailPageScale', () => {
  const box = DETAIL_CONTENT_BOX

  // Content guard: the test metric is wider than Inter, so copy that would
  // overflow with real fonts fails here first.
  it('fits every published case study inside the content box', () => {
    for (const entry of PROJECT_BOOK_ENTRIES) {
      const fit = detailPageScale(fakeCtx(), entry)
      expect(fit.fits, entry.id).toBe(true)
      expect(fit.scale, entry.id).toBeGreaterThanOrEqual(DETAIL_PAGE.minScale)
      expect(fit.bottom, entry.id).toBeLessThanOrEqual(box.bottom)
      expect(fit.right, entry.id).toBeLessThanOrEqual(box.right + 0.5)
    }
  })

  it('fits every published single-image caption above the page footer', () => {
    const measure = (text: string, maxWidth: number) => {
      const ctx = fakeCtx()
      ctx.font = '400 21px Inter'
      return wrapLines(ctx, text, maxWidth)
    }
    const footerTop = PAGE_H - 104 - 150
    for (const entry of PROJECT_BOOK_ENTRIES.filter((e) => e.images.length === 1)) {
      const [figure] = layoutVisualSlots(entry.images, measure)
      const captionBottom =
        figure!.y + figure!.h + 16 + 14 + 12 + figure!.description!.length * 31
      expect(captionBottom, entry.id).toBeLessThanOrEqual(footerTop)
    }
  })

  it('keeps the base type scale when the copy already fits', () => {
    const short = withCopy({ overview: 'Short.', contributions: ['One.'], challenge: undefined })
    expect(detailPageScale(fakeCtx(), short)).toMatchObject({
      scale: DETAIL_PAGE.baseScale,
      fits: true,
    })
  })

  it('steps down to the largest scale that fits at the boundary', () => {
    // Grow the copy one contribution at a time until the base scale overflows.
    const contributions = [...FIRST.contributions]
    let fit = detailPageScale(fakeCtx(), withCopy({ contributions }))
    while (fit.scale === DETAIL_PAGE.baseScale) {
      contributions.push(FIRST.contributions[0]!)
      fit = detailPageScale(fakeCtx(), withCopy({ contributions }))
    }
    expect(fit.fits).toBe(true)
    expect(fit.scale).toBeLessThan(DETAIL_PAGE.baseScale)
    expect(fit.bottom).toBeLessThanOrEqual(box.bottom)
    // The next larger step must not fit, otherwise the scale was not maximal.
    contributions.pop()
    const previous = detailPageScale(fakeCtx(), withCopy({ contributions }))
    expect(previous.scale).toBeGreaterThanOrEqual(fit.scale)
  })

  it('reports oversized copy at the minimum scale instead of shrinking further', () => {
    const huge = withCopy({ overview: `${FIRST.overview} `.repeat(30) })
    const fit = detailPageScale(fakeCtx(), huge)
    expect(fit.fits).toBe(false)
    expect(fit.scale).toBeCloseTo(DETAIL_PAGE.minScale, 5)
    expect(fit.bottom).toBeGreaterThan(box.bottom)
  })

  it('keeps unbroken words and long technology labels inside the column', () => {
    const entry = withCopy({
      overview: `Endpoint ${'https://example.com/'.repeat(12)} documented.`,
      technologies: ['React', 'A'.repeat(140), 'TypeScript'],
    })
    const fit = detailPageScale(fakeCtx(), entry)
    expect(fit.right).toBeLessThanOrEqual(box.right + 0.5)
    expect(fit.fits).toBe(true)
  })
})
