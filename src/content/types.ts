/**
 * Contracts for the static JSON content: shared facts in `src/content/<locale>/`
 * and profile copy in `src/content/profiles/<id>/` (see `./index.ts`).
 *
 * Every JSON module is assigned to one of these types in `./index.ts`, so a
 * missing or mistyped field fails type checking. Records keyed by domain ids
 * (skills, stories, sections, socials) reuse the feature's own id unions, so
 * adding an id in code without content (or the reverse) is a compile error.
 */
import type { PortfolioSectionId } from '../app/portfolio/lib/portfolioSections'
import type { ContactSocialId } from '../features/contact/model/contactConfig'
import type { ExperienceEntry } from '../features/experience/model/experienceConfig'
import type {
  ProjectId,
  ProjectImageRole,
} from '../features/projects/model/projectBookData'
import type {
  SkillBoardCategory,
  SkillGroup,
  SkillId,
} from '../features/skills/model/skillCatalog'
import type {
  EngineeringStory,
  EngineeringStoryId,
} from '../features/skills/model/storyCatalog'

export type CommonContent = {
  brand: { monogram: string }
  actions: { close: string }
  theme: { switchToLight: string; switchToDark: string }
}

export type {
  PortfolioProfileId,
  ProfileManifest,
  ProfileSeo,
  RuntimeProfile,
  SiteContentJson as SiteContent,
} from './profile/profileConfig'

export type NavigationSectionCopy = {
  number: string
  title: string
}

export type NavigationContent = {
  sections: Record<Exclude<PortfolioSectionId, 'intro'>, NavigationSectionCopy>
  landmarks: { primary: string; rail: string; sectionIndex: string }
  links: { contact: string; resume: string }
  menu: { toggle: string; openLabel: string; closeLabel: string }
  /** `goTo` accepts `{title}`. */
  sectionIndex: { goTo: string }
}

export type IntroContent = {
  caption: { separator: string; segments: readonly string[] }
  scrollHint: { words: readonly string[] }
}

export type AboutContent = {
  /**
   * The three animated hero lines, read together as the job title
   * (validated against `profile.json` `jobTitle`). Neutral line keys:
   * e.g. Senior / Frontend / Engineer or Full / Stack / Engineer.
   */
  heroLines: { lineOne: string; lineTwo: string; lineThree: string }
  greeting: { text: string; emoji: string }
  intro: { lead: string; detail: string }
  expertise: { primary: string; secondary: string }
  portrait: { alt: string; caption: string }
  scrollLabel: string
}

export type SkillCopy = {
  /** Full display name — never abbreviated away. */
  name: string
  /** Short keycap legend. */
  shortLabel: string
  /** Inspection copy — empty until authored. */
  description: string
}

/** Skill copy in `skills.json`, optionally refined per board (one id, several boards). */
export type SkillContentItem = SkillCopy & {
  boards?: Partial<Record<SkillBoardCategory, Partial<SkillCopy>>>
}

export type SkillsContent = {
  inspection: { idleTitle: string; idleLede: string }
  board: {
    ariaLabel: string
    keysLabel: string
    decorativeKey: string
    emptyCategory: string
  }
  categories: {
    groupLabel: string
    /**
     * The profile's boards; key order is the segmented-control order
     * (e.g. FE / AI, or FE / BE / AI).
     */
    boards: Partial<
      Record<
        SkillBoardCategory,
        {
          label: string
          ariaLabel: string
          /** Board heading in the semantic HTML fallback, e.g. Frontend Engineering. */
          title: string
        }
      >
    >
  }
  sound: { mute: string; enable: string }
  /** Labels for the groups used by the profile's boards. */
  groups: Partial<Record<SkillGroup, string>>
  /** Copy for every skill on the profile's boards (checked by activeProfile.test.ts). */
  items: Partial<Record<SkillId, SkillContentItem>>
}

export type StoryCopy = Pick<
  EngineeringStory,
  'title' | 'subtitle' | 'challenge' | 'approach' | 'outcome'
>

export type StoriesContent = {
  panel: {
    ariaLabel: string
    eyebrow: string
    hint: string
    carouselLabel: string
  }
  /** `eyebrow` accepts `{index}` and `{category}`. */
  card: { eyebrow: string; cta: string }
  detail: {
    eyebrow: string
    sections: { challenge: string; approach: string; outcome: string }
    relatedSkills: string
  }
  /** Labels for the categories of the profile's stories. */
  categoryLabels: Partial<Record<EngineeringStory['category'], string>>
  /** The profile's stories; shown in catalog order (`storiesConfig.ts`). */
  items: Partial<Record<EngineeringStoryId, StoryCopy>>
}

export type ProjectsContent = {
  section: { ariaLabel: string }
  book: {
    coverTitle: string
    /** Supporting cover label, e.g. ENGINEERING CASE STUDIES. */
    coverLabel: string
    /** Small secondary cover line. */
    coverNote: string
    sceneLabel: string
    loadingLabel: string
    toolbarLabel: string
    openLabel: string
    closeLabel: string
    nextLabel: string
    prevLabel: string
    detailsLabel: string
    detailsCloseLabel: string
    resetViewLabel: string
    zoomInLabel: string
    zoomOutLabel: string
    closeBookLabel: string
    fullscreenEnterLabel: string
    fullscreenExitLabel: string
    a11yControlsLabel: string
    zoomHint: string
  }
  /**
   * Canvas-painted page chrome. `kicker` accepts `{number}` and `{category}`;
   * `count` accepts `{total}`.
   */
  page: { kicker: string; count: string }
  /** Case-study field labels, shared by book pages, fallback and screen readers. */
  fields: Record<
    | 'overview'
    | 'role'
    | 'challenge'
    | 'contributions'
    | 'technologies'
    | 'confidentiality',
    string
  >
  /** Short captions for supporting images. */
  imageRoles: Record<ProjectImageRole, string>
  /** `field` accepts `{label}` and `{value}`. */
  a11y: { field: string; images: string }
  fallback: {
    empty: string
    navLabel: string
    previous: string
    next: string
  }
  /**
   * Settled-scene shortcut under the panel: "{prefix} [{key}] {suffix}".
   * `ariaLabel` names the action; `keyHint` feeds aria-keyshortcuts.
   */
  continue: {
    prefix: string
    key: string
    suffix: string
    ariaLabel: string
    keyHint: string
  }
}

export type ProjectImageCopy = {
  /** Path under `public/`, e.g. `/images/<project>/01-cover.webp`. */
  src: string
  alt: string
}

/** Confirmed, profile-independent project facts (`<locale>/projects/<id>.json`). */
export type ProjectFactsContent = {
  title: string
  category: string
  technologies: readonly string[]
  /** `cover` is the dominant visual; others are supporting images. */
  images: { cover: ProjectImageCopy } & Partial<
    Record<Exclude<ProjectImageRole, 'cover'>, ProjectImageCopy>
  >
  /** Shown for NDA / confidential work. */
  confidentiality?: string
  /** Only verified public URLs. */
  links?: readonly { label: string; href: string }[]
}

/** How a profile presents one project (`profiles/<id>/projects.json` → `studies`). */
export type ProjectCopyContent = {
  subtitle: string
  overview: string
  role: string
  challenge?: string
  contributions: readonly string[]
}

/** One commercial case study as the book renders it: facts + profile copy. */
export type ProjectCaseStudyContent = ProjectFactsContent & ProjectCopyContent

/** Profile project selection (`profiles/<id>/projects.json`). */
export type ProfileProjectsContent = {
  /** Selected project ids in book order (must exist in `<locale>/projects/`). */
  order: readonly string[]
  studies: Partial<Record<ProjectId, ProjectCopyContent>>
}

/** Case studies of the active profile's selected projects. */
export type ProjectCaseStudies = Partial<Record<ProjectId, ProjectCaseStudyContent>>

export type ExperienceContent = {
  heading: { title: string; lede: string }
  card: { tagsLabel: string }
  entries: readonly ExperienceEntry[]
}

/** Employer identities, roles and dates (`<locale>/experience.json`). */
export type SharedExperienceContent = Omit<ExperienceContent, 'entries'> & {
  entries: readonly Omit<ExperienceEntry, 'summary' | 'tags'>[]
}

/** Profile framing per employment entry id (`profiles/<id>/experience.json`). */
export type ProfileExperienceContent = {
  entries: Record<string, { summary: string; tags: readonly string[] }>
}

type ContactFieldCopy = { label: string; placeholder?: string }

export type ContactContent = {
  availability: string
  heading: { lineOne: string; lineTwo: string }
  description: string
  email: string
  socials: Record<ContactSocialId, { label: string; href: string }>
  links: {
    copy: string
    copied: string
    copyLabel: string
    copiedLabel: string
    copiedAnnouncement: string
    /** Accepts `{label}`. */
    externalLabel: string
  }
  form: {
    title: string
    lede: string
    fields: Record<'company' | 'name' | 'email' | 'message', ContactFieldCopy>
    submit: string
    sending: string
    privacyNote: string
    status: { success: string; error: string; unavailable: string }
  }
  /** `nameTooLong` / `messageTooLong` accept `{max}`. */
  validation: {
    nameRequired: string
    nameTooLong: string
    emailRequired: string
    emailTooLong: string
    emailInvalid: string
    messageRequired: string
    messageTooShort: string
    messageTooLong: string
    rejected: string
  }
}

export type FooterContent = {
  copyright: string
  tagline: string
  backToTop: string
  /** Privacy notice and analytics choice (footer dialog). */
  privacy: {
    open: string
    openLabel: string
    title: string
    summary: string
    collected: string
    switchLabel: string
    on: string
    off: string
    saved: string
    browserOptOut: string
    inactive: string
    close: string
  }
}
