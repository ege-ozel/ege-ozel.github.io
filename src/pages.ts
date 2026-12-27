import type { Locale } from './types';

/** Every prerendered page: the portfolio, the Grocery case study and the one-minute presentation. */
export type PageId = 'home' | 'grocery' | 'presentation';
export const pageIds: readonly PageId[] = ['home', 'grocery', 'presentation'];

export function isPageId(value: unknown): value is PageId {
  return pageIds.includes(value as PageId);
}

/** "/", "/projects/grocery/" and "/presentation/"; Turkish pages sit under "/tr". */
export function pagePath(page: PageId, locale: Locale): string {
  const prefix = locale === 'en' ? '' : `/${locale}`;
  if (page === 'home') return `${prefix}/`;
  return page === 'grocery' ? `${prefix}/projects/grocery/` : `${prefix}/${page}/`;
}
