import type { Locale, Shot as ShotData } from '../types';

/** The widest a screen is drawn on any page. */
const SIZES = '260px';

interface Props {
  shot: ShotData;
  locale: Locale;
  /** Above the fold: load at once. `priority` also raises the fetch priority (one image per page). */
  eager?: boolean;
  priority?: boolean;
}

const srcSet = (base: string, ext: string) => `${base}-390.${ext} 390w, ${base}-1170.${ext} 1170w`;

/** A real 390×844 phone screen of Grocery, sharp up to three pixels per point, AVIF with a WebP fallback. */
export function Shot({ shot, locale, eager = false, priority = false }: Props) {
  return (
    <picture>
      <source type="image/avif" srcSet={srcSet(shot.base, 'avif')} sizes={SIZES} />
      <source type="image/webp" srcSet={srcSet(shot.base, 'webp')} sizes={SIZES} />
      <img
        className="shot"
        src={`${shot.base}-390.webp`}
        width={390}
        height={844}
        alt={shot.alt[locale]}
        loading={eager ? 'eager' : 'lazy'}
        fetchPriority={priority ? 'high' : 'auto'}
        decoding="async"
      />
    </picture>
  );
}
