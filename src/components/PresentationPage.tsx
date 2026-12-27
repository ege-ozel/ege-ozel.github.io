import type { ReactNode } from 'react';
import { profile } from '../data/profile';
import { projects } from '../data/projects';
import media from '../data/presentationMedia.json';
import { createT } from '../i18n';
import { pagePath } from '../pages';
import { copy } from '../presentation/copy';
import type { Locale } from '../types';
import { ExternalLink } from './ExternalLink';
import { Icon } from './Icon';
import { PageTop } from './PageTop';

const MEDIA = '/media/presentation';

function Picture({ name, alt, eager }: { name: string; alt: string; eager?: boolean }) {
  return (
    <img
      className="pres-picture"
      src={`${MEDIA}/${name}.webp`}
      alt={alt}
      width={1280}
      height={720}
      loading={eager ? undefined : 'lazy'}
      decoding="async"
    />
  );
}

/**
 * The one-minute presentation as a plain page: the cover, two buttons and the same story in
 * writing. Knows nothing about three.js; src/presentation/boot.ts shows and wires the start button.
 */
export function PresentationPage({ locale }: { locale: Locale }) {
  const t = createT(locale);
  const c = copy[locale];
  const newTab = ` (${t('link.newTab')})`;

  const videoSize = (shape: '16x9' | '9x16') => `${(media[`${locale}-${shape}`].bytes / 1_000_000).toLocaleString(locale, { maximumFractionDigits: 1, minimumFractionDigits: 1 })} MB`;

  const product = (id: string, picture: string, alt: string, body: ReactNode) => {
    const project = projects.find((p) => p.id === id);
    if (!project) throw new Error(`Unknown project ${id}`);
    const [link] = project.links;
    return (
      <section className="pres-product" aria-labelledby={`pres-${id}`}>
        <Picture name={`${picture}-${locale}`} alt={alt} />
        <div className="pres-product__text">
          <h3 id={`pres-${id}`} className="cs-h2">
            {project.title}
          </h3>
          {body}
          {link && (
            <ExternalLink className="btn" href={link.href} hint={`: ${project.title}${newTab}`}>
              {t(`link.${link.kind}`)}
            </ExternalLink>
          )}
        </div>
      </section>
    );
  };

  return (
    <div className="cs pres">
      <a className="skip" href="#presentation">
        {c.skip}
      </a>
      <PageTop locale={locale} page="presentation" />

      <main id="presentation" className="cs-main" tabIndex={-1}>
        <section className="pres-cover" aria-labelledby="pres-title">
          <h1 id="pres-title" className="cs-h1">
            {c.heading}
          </h1>
          <p className="cs-lead">{c.lead}</p>
          <ul className="actions">
            <li>
              <button type="button" className="btn btn--primary" data-present="start" hidden>
                {c.start}
              </button>
            </li>
            <li>
              <a className="btn" data-present="video" href={`${MEDIA}/presentation-${locale}-16x9.mp4`}>
                {c.video}
                <span className="btn__meta" data-size-wide={videoSize('16x9')} data-size-upright={videoSize('9x16')}>
                  {videoSize('16x9')}
                </span>
              </a>
            </li>
          </ul>
          <Picture name={`cover-${locale}`} alt={c.coverAlt} eager />
        </section>

        <section id="presentation-written" className="cs-section" aria-labelledby="pres-written">
          <h2 id="pres-written" className="cs-h2">
            {c.written}
          </h2>
          {product(
            'grocery',
            'grocery',
            c.groceryAlt,
            <>
              <p>{c.groceryText}</p>
              <p className="cs-small">{c.groceryNote}</p>
            </>,
          )}
          {product(
            'trackmesh',
            'trackmesh',
            c.trackmeshAlt,
            <>
              <p>{c.trackmeshText}</p>
              <ol className="cs-list pres-steps">
                {[c.folder, c.chunks, c.changed, c.signed, c.sent, c.review].map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <p className="cs-small">
                {c.example}. {c.trackmeshNote}.
              </p>
            </>,
          )}
          {product(
            'metronome',
            'chronobeat',
            c.chronobeatAlt,
            <>
              <p>{c.chronobeatText}</p>
              <p className="cs-small">{c.chronobeatNote}</p>
            </>,
          )}
        </section>

        <section className="cs-section cs-contact" aria-labelledby="pres-contact">
          <h2 id="pres-contact" className="cs-h2">
            {c.contact}
          </h2>
          <p className="cs-prose">{profile.tagline[locale]}</p>
          <ul className="actions">
            <li>
              <a className="btn btn--primary" href={`${pagePath('home', locale)}#work`}>
                {c.projects}
              </a>
            </li>
            <li>
              <a className="btn" href={profile.publicCv[locale]} type="application/pdf">
                {t('link.cv')}
              </a>
            </li>
            <li>
              <ExternalLink className="btn" href={profile.linkedin} hint={newTab}>
                {t('link.linkedin')}
              </ExternalLink>
            </li>
            <li>
              <ExternalLink className="btn" href={profile.github} hint={newTab}>
                {t('link.github')}
              </ExternalLink>
            </li>
            <li>
              <a className="btn" href={`mailto:${profile.email}`}>
                {t('link.email')}
              </a>
            </li>
          </ul>
        </section>
      </main>

      <footer className="cs-footer">
        <a href={pagePath('home', locale)}>
          <Icon name="arrowLeft" /> {t('case.back')}
        </a>
        <span>{t('footer.note')}</span>
      </footer>
    </div>
  );
}
