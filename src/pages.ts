import type { Locale } from './types';

/** Every prerendered page: the portfolio, the two case studies and the one-minute presentation. */
export type PageId = 'home' | 'grocery' | 'wsm' | 'presentation';
export const pageIds: readonly PageId[] = ['home', 'grocery', 'wsm', 'presentation'];

export function isPageId(value: unknown): value is PageId {
  return pageIds.includes(value as PageId);
}

/** "/", "/projects/grocery/", "/projects/wsm/" and "/presentation/"; Turkish pages sit under "/tr". */
export function pagePath(page: PageId, locale: Locale): string {
  const prefix = locale === 'en' ? '' : `/${locale}`;
  if (page === 'home') return `${prefix}/`;
  return page === 'grocery' || page === 'wsm' ? `${prefix}/projects/${page}/` : `${prefix}/${page}/`;
}
