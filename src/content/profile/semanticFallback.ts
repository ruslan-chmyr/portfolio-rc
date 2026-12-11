/**
 * Build-time semantic HTML for `#root`: the portfolio's real content as a
 * plain, readable document. It is what non-JavaScript visitors and crawlers
 * get; with JavaScript it stays hidden (`html.has-js`) until React replaces
 * it on mount, so the interactive experience is unchanged.
 *
 * Every string comes from the same shared + active-profile content the app
 * renders (composed with `composeContent.ts`) — no SEO-only copy.
 *
 * Self-contained (structural types only): it runs under the node tsconfig.
 */

export type FallbackContent = {
  name: string
  jobTitle: string
  resumeUrl: string
  about: {
    intro: { lead: string; detail: string }
    expertise: { primary: string; secondary: string }
  }
  navigation: {
    sections: Record<'about' | 'expertise' | 'experience' | 'projects' | 'contact', { title: string }>
    links: { resume: string }
  }
  experience: {
    heading: { title: string; lede: string }
    entries: readonly {
      id: string
      dateTime: string
      period: string
      role: string
      organization: string
      summary: string
      tags?: readonly string[]
    }[]
  }
  /** The profile's keyboard boards in order, each with its skills' composed copy. */
  skills: {
    boards: readonly {
      id: string
      title: string
      skills: readonly { name: string; description: string }[]
    }[]
  }
  stories: {
    panel: { ariaLabel: string }
    detail: { sections: { challenge: string; approach: string; outcome: string } }
    items: Readonly<Record<string, { title: string; subtitle: string; challenge: string; approach: string; outcome: string }>>
  }
  projects: {
    fields: Record<'overview' | 'role' | 'challenge' | 'contributions' | 'technologies' | 'confidentiality', string>
    studies: readonly {
      id: string
      title: string
      subtitle: string
      category: string
      overview: string
      role: string
      challenge?: string
      contributions: readonly string[]
      technologies: readonly string[]
      confidentiality?: string
    }[]
  }
  contact: {
    description: string
    email: string
    socials: Readonly<Record<string, { label: string; href: string }>>
    externalLabel: string
  }
  footer: { copyright: string }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

const e = escapeHtml

function externalLink(href: string, label: string, template: string): string {
  const aria = template.replace('{label}', label)
  return `<a href="${e(href)}" target="_blank" rel="noopener noreferrer" aria-label="${e(aria)}">${e(label)}</a>`
}

function section(id: string, title: string, body: string): string {
  return `<section aria-labelledby="fallback-${id}"><h2 id="fallback-${id}">${e(title)}</h2>${body}</section>`
}

export function renderSemanticFallback(c: FallbackContent): string {
  const s = c.navigation.sections
  const resume = c.resumeUrl
    ? `<p>${externalLink(c.resumeUrl, c.navigation.links.resume, c.contact.externalLabel)}</p>`
    : ''

  const about = section(
    'about',
    s.about.title,
    `<p>${e(c.about.intro.lead)}</p><p>${e(c.about.intro.detail)}</p>` +
      `<p><strong>${e(c.about.expertise.primary)}</strong></p><p>${e(c.about.expertise.secondary)}</p>`,
  )

  const skills = section(
    'skills',
    s.expertise.title,
    c.skills.boards
      .map(
        (board) =>
          `<h3>${e(board.title)}</h3><dl>${board.skills
            .map((skill) => `<dt>${e(skill.name)}</dt>${skill.description ? `<dd>${e(skill.description)}</dd>` : ''}`)
            .join('')}</dl>`,
      )
      .join(''),
  )

  const labels = c.stories.detail.sections
  const stories = section(
    'stories',
    c.stories.panel.ariaLabel,
    Object.values(c.stories.items)
      .map(
        (story) =>
          `<article><h3>${e(story.title)}</h3><p>${e(story.subtitle)}</p>` +
          `<h4>${e(labels.challenge)}</h4><p>${e(story.challenge)}</p>` +
          `<h4>${e(labels.approach)}</h4><p>${e(story.approach)}</p>` +
          `<h4>${e(labels.outcome)}</h4><p>${e(story.outcome)}</p></article>`,
      )
      .join(''),
  )

  const experience = section(
    'experience',
    c.experience.heading.title,
    `<p>${e(c.experience.heading.lede)}</p>` +
      c.experience.entries
        .map(
          (entry) =>
            `<article><h3>${e(entry.role)} · ${e(entry.organization)}</h3>` +
            `<p><time datetime="${e(entry.dateTime)}">${e(entry.period)}</time></p>` +
            `<p>${e(entry.summary)}</p>` +
            (entry.tags?.length ? `<ul>${entry.tags.map((t) => `<li>${e(t)}</li>`).join('')}</ul>` : '') +
            `</article>`,
        )
        .join(''),
  )

  const f = c.projects.fields
  const projects = section(
    'projects',
    s.projects.title,
    c.projects.studies
      .map(
        (p) =>
          `<article><h3>${e(p.title)}</h3><p>${e(p.subtitle)} · ${e(p.category)}</p>` +
          `<h4>${e(f.overview)}</h4><p>${e(p.overview)}</p>` +
          `<h4>${e(f.role)}</h4><p>${e(p.role)}</p>` +
          (p.challenge ? `<h4>${e(f.challenge)}</h4><p>${e(p.challenge)}</p>` : '') +
          `<h4>${e(f.contributions)}</h4><ul>${p.contributions.map((x) => `<li>${e(x)}</li>`).join('')}</ul>` +
          `<h4>${e(f.technologies)}</h4><p>${p.technologies.map(e).join(', ')}</p>` +
          (p.confidentiality ? `<p><small>${e(p.confidentiality)}</small></p>` : '') +
          `</article>`,
      )
      .join(''),
  )

  const contact = section(
    'contact',
    s.contact.title,
    `<p>${e(c.contact.description)}</p>` +
      `<p><a href="mailto:${e(c.contact.email)}">${e(c.contact.email)}</a></p>` +
      `<ul>${Object.values(c.contact.socials)
        .map((social) => `<li>${externalLink(social.href, social.label, c.contact.externalLabel)}</li>`)
        .join('')}</ul>`,
  )

  return [
    '<main class="portfolio-fallback" data-portfolio-fallback>',
    `<header><h1>${e(c.name)} — ${e(c.jobTitle)}</h1>${resume}</header>`,
    about,
    skills,
    stories,
    experience,
    projects,
    contact,
    `<footer><p>${e(c.footer.copyright)}</p></footer>`,
    '</main>',
  ].join('\n      ')
}

/**
 * Styles for the fallback, inlined in `<head>`. Without JavaScript the app's
 * scroll lock never lifts, so it is undone here; with JavaScript
 * (`html.has-js`, set by an inline script) the fallback is not displayed.
 */
export const SEMANTIC_FALLBACK_STYLE = `<style>
      html.has-js .portfolio-fallback { display: none; }
      /* :root raises specificity above the app's scroll lock, which loads later. */
      :root:not(.has-js), :root:not(.has-js) body { overflow: auto; height: auto; background: #07080b; }
      .portfolio-fallback { box-sizing: border-box; max-width: 46rem; margin: 0 auto; padding: 3rem 1.5rem 4rem; color: #e6e9ef; font: 1rem/1.65 Inter, system-ui, -apple-system, "Segoe UI", sans-serif; }
      .portfolio-fallback h1 { font-size: 2rem; line-height: 1.2; margin: 0 0 1rem; }
      .portfolio-fallback h2 { font-size: 1.35rem; margin: 2.75rem 0 1rem; padding-top: 1.25rem; border-top: 1px solid #2a2f3a; }
      .portfolio-fallback h3 { font-size: 1.1rem; margin: 1.75rem 0 0.4rem; }
      .portfolio-fallback h4 { font-size: 0.8rem; margin: 1rem 0 0.25rem; letter-spacing: 0.08em; text-transform: uppercase; color: #a9b3c4; }
      .portfolio-fallback p, .portfolio-fallback ul, .portfolio-fallback dl { margin: 0 0 0.75rem; }
      .portfolio-fallback dt { font-weight: 600; margin-top: 0.75rem; }
      .portfolio-fallback dd { margin: 0; color: #c4cad6; }
      .portfolio-fallback a { color: #8fb1ff; }
      .portfolio-fallback small { color: #a9b3c4; }
    </style>`

/** Marks JavaScript as available before first paint, so the fallback never flashes. */
export const HAS_JS_SCRIPT = `<script>document.documentElement.classList.add('has-js')</script>`
