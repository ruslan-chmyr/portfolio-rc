import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import frontendSkills from '../../../content/profiles/frontend/skills.json'
import fullstackSkills from '../../../content/profiles/fullstack/skills.json'

/**
 * Skill Inspection reserves a fixed band for the selected skill's text (the
 * slot clips, so the stage below never reflows). These guards keep that band
 * tied to the rendered type and to the copy that has been verified to fit.
 */
const here = dirname(fileURLToPath(import.meta.url))
const css = readFileSync(join(here, 'skills.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')

/**
 * Longest description verified in Chrome to wrap to the reserved
 * --skills-inspection-desc-lines (4) at both measures (38ch desktop, 34ch
 * stacked) from 360px to 2560px wide, FE / BE / AI boards, 3D and 2D layouts.
 * Longer copy: re-measure, then raise the line budget in skills.css.
 */
const VERIFIED_MAX_DESCRIPTION_CHARS = 161
const RESERVED_DESCRIPTION_LINES = 4

type SkillsJson = { items: Record<string, { name: string; description?: string }> }

function descriptions(json: SkillsJson) {
  return Object.values(json.items).map((item) => ({
    name: item.name,
    length: (item.description ?? '').trim().length,
  }))
}

/** All declarations of `prop` inside rules whose selector contains `selector`. */
function declarations(selector: string, prop: string): string[] {
  const values: string[] = []
  const rule = /([^{}]+)\{([^{}]*)\}/g
  for (const match of css.matchAll(rule)) {
    const selectors = match[1].trim()
    if (!selectors.split(',').some((s) => s.trim().endsWith(selector))) continue
    for (const decl of match[2].split(';')) {
      const [name, ...rest] = decl.split(':')
      if (name?.trim() === prop) values.push(rest.join(':').replace(/\s+/g, ' ').trim())
    }
  }
  return values
}

describe('Skill Inspection fit', () => {
  it('every profile description fits the verified line budget', () => {
    for (const [profile, json] of [
      ['frontend', frontendSkills],
      ['fullstack', fullstackSkills],
    ] as const) {
      for (const { name, length } of descriptions(json as SkillsJson)) {
        expect(
          length,
          `${profile} / ${name}: ${length} chars — re-verify the Skill Inspection band`,
        ).toBeLessThanOrEqual(VERIFIED_MAX_DESCRIPTION_CHARS)
      }
    }
  })

  it('reserves the description lines from the same type scale the text uses', () => {
    expect(declarations('.skills-section', '--skills-inspection-desc-lines')).toEqual([
      String(RESERVED_DESCRIPTION_LINES),
    ])
    const fit = declarations('.skills-section', '--skills-inspection-fit').join(' ')
    expect(fit).toContain('var(--skills-inspection-desc-lines) * var(--skills-inspection-desc-size) * 1.45')
    expect(fit).toContain('var(--skills-inspection-name-size) * 1.08')

    expect(declarations('.skills-inspection__description', 'font-size')).toContain(
      'var(--skills-inspection-desc-size)',
    )
    expect(declarations('.skills-inspection__description', 'line-height')).toContain('1.45')
    expect(
      declarations(".skills-inspection[data-mode='skill'] .skills-inspection__name", 'font-size'),
    ).toEqual(['var(--skills-inspection-name-size)'])
  })

  it('never lets a breakpoint shrink the clipping slot below the fit height', () => {
    const heights = declarations('.skills-section__inspection-slot', 'height')
    expect(heights.length).toBeGreaterThanOrEqual(3)
    for (const height of heights) {
      expect(height).toMatch(/^max\(.*var\(--skills-inspection-fit\)\)$/)
    }
  })

  it('shows the whole text: no truncation or ellipsis on inspection copy', () => {
    for (const selector of ['.skills-inspection__description', '.skills-inspection__lede']) {
      expect(declarations(selector, '-webkit-line-clamp')).toEqual([])
      expect(declarations(selector, 'line-clamp')).toEqual([])
      expect(declarations(selector, 'text-overflow')).toEqual([])
    }
  })

  it('keeps the 2D fallback chips clear of the heading and the next panel', () => {
    // Desktop: the heading overhangs the stage by band − lead; the chip grid starts below it.
    expect(declarations('.skills-section__inspection-slot', 'margin-bottom')).toContain(
      'calc(var(--skills-heading-lead) - var(--skills-inspection-band))',
    )
    expect(declarations('.skills-fallback', 'padding-top')).toContain(
      'calc(var(--skills-inspection-band) - var(--skills-heading-lead) + 0.85rem)',
    )
    // Permanent 2D layouts — no WebGL from the start, or the 3D board failed at
    // runtime — grow the stage with the chips instead of overflowing.
    for (const mode of ['fallback', 'error']) {
      const stage = `.skills-section[data-skills-keyboard='${mode}'] .skills-section__stage`
      expect(declarations(stage, 'height'), mode).toEqual(['auto'])
      expect(declarations(stage, 'max-height'), mode).toEqual(['none'])
      expect(declarations(stage, 'min-height'), mode).toEqual(['var(--skills-stage-h)'])
    }
    // The transient loading placeholder keeps the fixed band the canvas mounts into.
    expect(declarations(".skills-section[data-skills-keyboard='loading'] .skills-section__stage", 'height')).toEqual([])
  })
})
