import { createT } from '../i18n';
import { useLightbox } from '../lightbox';
import type { Locale, Poster, Project } from '../types';

const WIDTH = 1600;
const HEIGHT = 1000;

interface ScreenProps {
  poster: Poster;
  title: string;
  locale: Locale;
  /** How wide the picture is on the page, for picking a file that stays sharp. */
  sizes: string;
}

/** One real app screen. It opens large in the lightbox; without script the link opens the picture. */
export function Screen({ poster, title, locale, sizes }: ScreenProps) {
  const t = createT(locale);
  const openLightbox = useLightbox();
  const srcSet = (ext: string) => [800, WIDTH].map((width) => `${poster.base}-${width}.${ext} ${width}w`).join(', ');
  const src = `${poster.base}-${WIDTH}.webp`;
  const alt = poster.alt[locale];
  return (
    <a
      className="screen"
      href={src}
      aria-label={`${alt} (${t('case.enlarge')})`}
      onClick={(event) => {
        event.preventDefault();
        openLightbox({ src, title, image: { alt, width: WIDTH, height: HEIGHT } });
      }}
    >
      <picture>
        <source type="image/avif" srcSet={srcSet('avif')} sizes={sizes} />
        <source type="image/webp" srcSet={srcSet('webp')} sizes={sizes} />
        <img src={src} width={WIDTH} height={HEIGHT} alt="" loading="lazy" decoding="async" />
      </picture>
    </a>
  );
}

/** A card's pictures: the main screen, then up to two details under it. */
export function ProjectMedia({ project, locale }: { project: Project; locale: Locale }) {
  const { poster, shots = [], pictureNote, title } = project;
  if (!poster) return null;
  return (
    <div className="card__media">
      <Screen poster={poster} title={title} locale={locale} sizes="(min-width: 960px) 600px, 92vw" />
      {shots.map((shot) => (
        <Screen key={shot.base} poster={shot} title={title} locale={locale} sizes="(min-width: 960px) 300px, 45vw" />
      ))}
      {pictureNote && <p className="card__note">{pictureNote[locale]}</p>}
    </div>
  );
}
