export type Locale = 'en' | 'tr';
export const locales: readonly Locale[] = ['en', 'tr'];

/** A string in every supported language. */
export type Text = Record<Locale, string>;

export type Status = 'live' | 'preview' | 'prototype' | 'inDevelopment';
export type Device = 'desktop' | 'mobile';
export type LinkKind = 'demo' | 'app' | 'code' | 'marketplace' | 'release' | 'site';

export interface ProjectLink {
  kind: LinkKind;
  href: string;
}

/** Files live at `${base}-${width}.{avif,webp}`; see scripts/build-media.mjs. */
export interface Poster {
  base: string;
  alt: Text;
}

export interface Project {
  id: string;
  title: string;
  /** `hero` leads the page, `film` shows inside its product's card; the rest are cards and the compact grid. */
  placement: 'hero' | 'featured' | 'more' | 'film';
  device: Device;
  accent: string;
  status?: Status;
  summary: Text;
  myPart: Text;
  notes?: { challenge: Text; approach: Text; status?: Text };
  tags: string[];
  poster: Poster | null;
  /** More real screens, smaller, under the main one. */
  shots?: Poster[];
  /** Says where the pictures come from when they are not plain captures of the app. */
  pictureNote?: Text;
  /** A finished film, MP4 with sound. */
  film?: string;
  links: ProjectLink[];
  /** The project's own case-study page, if it has one. */
  caseStudy?: 'grocery' | 'wsm';
}

/** A figure in the header, such as "2 years". */
export interface Stat {
  value: Text;
  label: Text;
}

/** A real app screen: files live at `${base}-{390,1170}.{avif,webp}` (see scripts/grocery-screens.mjs). */
export interface Shot {
  base: string;
  alt: Text;
}

/** The featured project under the header: a short pitch next to real screens. */
export interface Hero {
  projectId: string;
  title: Text;
  summary: Text;
  shots: Shot[];
}

export interface Job {
  company: string;
  /** Only addresses that were opened and checked. */
  companyUrl?: string;
  role: Text;
  period: Text;
  bullets: Text[];
}

export interface Degree {
  title: Text;
  school: Text;
  year: string;
  link?: { label: Text; href: string };
}
