import { createT, type UiKey } from '../i18n';
import { useLightbox } from '../lightbox';
import { pagePath } from '../pages';
import type { LinkKind, Locale, Project } from '../types';
import { ExternalLink } from './ExternalLink';

const linkLabel: Record<LinkKind, UiKey> = {
  demo: 'link.demo',
  app: 'link.app',
  code: 'link.code',
  marketplace: 'link.marketplace',
  release: 'link.release',
  site: 'link.site',
};

/** One way in (the live app or the download), then the case study, the film and the code. */
export function ProjectLinks({ project, locale }: { project: Project; locale: Locale }) {
  const t = createT(locale);
  const openLightbox = useLightbox();
  const { title, film, links } = project;
  const main = links.find((link) => link.kind !== 'code');
  const code = links.find((link) => link.kind === 'code');
  const button = (link: typeof main, className: string) =>
    link && (
      <li>
        <ExternalLink className={className} href={link.href} hint={`: ${title} (${t('link.newTab')})`}>
          {t(linkLabel[link.kind])}
        </ExternalLink>
      </li>
    );
  return (
    <ul className="links" aria-label={t('card.links')}>
      {button(main, 'btn btn--small btn--primary')}
      {project.caseStudy && (
        <li>
          <a className="btn btn--small" href={pagePath(project.caseStudy, locale)}>
            {t('link.case')}
            <span className="sr-only">: {title}</span>
          </a>
        </li>
      )}
      {film && (
        <li>
          <a
            className="btn btn--small"
            href={film}
            onClick={(event) => {
              event.preventDefault();
              openLightbox({ src: film, title });
            }}
          >
            {t('link.film')}
            <span className="sr-only">: {title}</span>
          </a>
        </li>
      )}
      {button(code, 'btn btn--small')}
    </ul>
  );
}
