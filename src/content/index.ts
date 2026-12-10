/**
 * Typed entry point for static portfolio copy.
 *
 * Each JSON file is imported statically (bundled, no runtime fetch) and
 * assigned to its contract from `./types`, which validates the shape at
 * compile time. Import only the section you need; unused sections are
 * tree-shaken.
 *
 * Only `en` exists today. A future locale adds `src/content/<locale>/` with
 * the same files and swaps these imports — components stay unchanged.
 */
import about from './en/about.json'
import common from './en/common.json'
import contact from './en/contact.json'
import experience from './en/experience.json'
import footer from './en/footer.json'
import intro from './en/intro.json'
import metadata from './en/metadata.json'
import navigation from './en/navigation.json'
import alty from './en/projects/alty.json'
import angelbe from './en/projects/angelbe.json'
import gamificationWidgets from './en/projects/gamification-widgets.json'
import igamingBackoffice from './en/projects/igaming-backoffice.json'
import projects from './en/projects/index.json'
import revealio from './en/projects/revealio.json'
import skills from './en/skills.json'
import stories from './en/stories.json'
import type {
  AboutContent,
  CommonContent,
  ContactContent,
  ExperienceContent,
  FooterContent,
  IntroContent,
  MetadataContent,
  NavigationContent,
  ProjectCaseStudies,
  ProjectsContent,
  SkillsContent,
  StoriesContent,
} from './types'

export const aboutContent: AboutContent = about
export const commonContent: CommonContent = common
export const contactContent: ContactContent = contact
export const experienceContent: ExperienceContent = experience
export const footerContent: FooterContent = footer
export const introContent: IntroContent = intro
export const metadataContent: MetadataContent = metadata
export const navigationContent: NavigationContent = navigation
export const projectsContent: ProjectsContent = projects
/** Case studies keyed by project id; order lives in the projects model. */
export const projectCaseStudies: ProjectCaseStudies = {
  angelbe,
  revealio,
  alty,
  'gamification-widgets': gamificationWidgets,
  'igaming-backoffice': igamingBackoffice,
}
export const skillsContent: SkillsContent = skills
export const storiesContent: StoriesContent = stories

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
