/**
 * Typed entry point for static portfolio copy.
 *
 * Content is split in two layers (see docs/CONTENT_PROFILES.md):
 * - `./en/` — shared facts: identity, contact, navigation, employers and
 *   dates, confirmed project facts. Identical for every profile.
 * - `@profile/` — the active professional profile
 *   (`./profiles/<id>/`, chosen by VITE_PORTFOLIO_PROFILE at build time):
 *   positioning copy, skills, stories, experience summaries, project
 *   selection and project copy. Only the active profile is bundled.
 *
 * The exports below keep their original names and shapes; profile overrides
 * are applied explicitly per field (no generic deep merge).
 */
import profileAbout from '@profile/about.json'
import profileExperience from '@profile/experience.json'
import profileIntro from '@profile/intro.json'
import profileProjects from '@profile/projects.json'
import profileSkills from '@profile/skills.json'
import profileStories from '@profile/stories.json'
import common from './en/common.json'
import contact from './en/contact.json'
import experience from './en/experience.json'
import footer from './en/footer.json'
import navigation from './en/navigation.json'
import alty from './en/projects/alty.json'
import angelbe from './en/projects/angelbe.json'
import gamificationWidgets from './en/projects/gamification-widgets.json'
import igamingBackoffice from './en/projects/igaming-backoffice.json'
import projects from './en/projects/index.json'
import revealio from './en/projects/revealio.json'
import site from './en/site.json'
import type {
  AboutContent,
  CommonContent,
  ContactContent,
  ExperienceContent,
  FooterContent,
  IntroContent,
  NavigationContent,
  ProfileExperienceContent,
  ProfileProjectsContent,
  ProjectCaseStudies,
  ProjectFactsContent,
  ProjectsContent,
  SharedExperienceContent,
  SharedProjectsContent,
  SiteContent,
  SkillsContent,
  StoriesContent,
} from './types'
import type { ProjectId } from '../features/projects/model/projectBookData'

function contentError(message: string): Error {
  return new Error(`[portfolio content] ${message}`)
}

// --- Shared facts -----------------------------------------------------------

export const siteContent: SiteContent = site
export const commonContent: CommonContent = common
export const contactContent: ContactContent = contact
export const footerContent: FooterContent = footer
export const navigationContent: NavigationContent = navigation

const sharedExperience: SharedExperienceContent = experience
const sharedProjects: SharedProjectsContent = projects

/** Confirmed facts for every known project, keyed by stable project id. */
const projectFacts: Record<ProjectId, ProjectFactsContent> = {
  angelbe,
  revealio,
  alty,
  'gamification-widgets': gamificationWidgets,
  'igaming-backoffice': igamingBackoffice,
}

// --- Active profile ---------------------------------------------------------

export const aboutContent: AboutContent = profileAbout
export const introContent: IntroContent = profileIntro
export const skillsContent: SkillsContent = profileSkills
export const storiesContent: StoriesContent = profileStories

const experienceOverrides: ProfileExperienceContent = profileExperience
const profileProjectSelection: ProfileProjectsContent = profileProjects

/** Shared employment facts + the profile's summary and tags per entry. */
export const experienceContent: ExperienceContent = {
  ...sharedExperience,
  entries: sharedExperience.entries.map((fact) => {
    const override = experienceOverrides.entries[fact.id]
    if (!override) throw contentError(`No experience summary for "${fact.id}".`)
    return { ...fact, summary: override.summary, tags: override.tags }
  }),
}

export const projectsContent: ProjectsContent = {
  ...sharedProjects,
  book: { ...sharedProjects.book, years: profileProjectSelection.coverYears },
}

/** Book order chosen by the active profile. */
export const projectSelection: readonly ProjectId[] =
  profileProjectSelection.order.map((id) => {
    if (!Object.hasOwn(projectFacts, id)) throw contentError(`Unknown project "${id}".`)
    return id as ProjectId
  })

/** Case studies for the selected projects: shared facts + profile copy. */
export const projectCaseStudies: ProjectCaseStudies = Object.fromEntries(
  projectSelection.map((id) => {
    const copy = profileProjectSelection.studies[id]
    if (!copy) throw contentError(`No project copy for "${id}".`)
    const facts = projectFacts[id]
    return [
      id,
      {
        title: facts.title,
        category: facts.category,
        technologies: facts.technologies,
        images: facts.images,
        confidentiality: facts.confidentiality,
        links: facts.links,
        subtitle: copy.subtitle,
        overview: copy.overview,
        role: copy.role,
        challenge: copy.challenge,
        contributions: copy.contributions,
      },
    ]
  }),
)

/**
 * Fill `{name}` placeholders in a content template.
 * Unknown placeholders are left as-is so missing values stay visible.
 *
 * Defined here rather than re-exported from a sibling module: a re-export
 * barrel made Rolldown split this module (plus React) into an extra eagerly
 * preloaded chunk shared with the lazy 3D scenes.
 */
export function formatContent(
  template: string,
  values: Readonly<Record<string, string | number>>,
): string {
  return template.replace(/\{(\w+)\}/g, (match, key: string) =>
    Object.hasOwn(values, key) ? String(values[key]) : match,
  )
}

export type * from './types'
