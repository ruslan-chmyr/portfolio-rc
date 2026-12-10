import { describe, expect, it } from 'vitest'
import type { ProjectBookImage } from '../model/projectBookData'
import { PROJECT_BOOK_ENTRIES } from '../model/projectBookData'
import { layoutVisualSlots } from './createBookPageTexture'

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
