import { createT, statusKey } from '../i18n';
import { cssVars } from '../css';
import type { Locale, Project } from '../types';
import { ProjectLinks } from './ProjectLinks';
import { ProjectMedia } from './ProjectMedia';

interface Props {
  project: Project;
  locale: Locale;
}

export function ProjectCard({ project, locale }: Props) {
  const t = createT(locale);
  const titleId = `${project.id}-title`;

  return (
    <article id={project.id} className="card" aria-labelledby={titleId} style={cssVars({ '--accent-project': project.accent })}>
      <ProjectMedia project={project} locale={locale} />
      <div className="card__body">
        <div className="card__head">
          <h3 id={titleId} className="card__title">
            {project.title}
          </h3>
          {project.status && (
            <span className={`status status--${project.status}`}>{t(statusKey[project.status])}</span>
          )}
        </div>
        <p className="card__summary">{project.summary[locale]}</p>
        <ul className="tags" aria-label={t('card.tags')}>
          {project.tags.map((tag) => (
            <li key={tag}>{tag}</li>
          ))}
        </ul>
        <p className="card__part">
          <span className="card__label">{t('card.myPart')}:</span> {project.myPart[locale]}
        </p>
        <ProjectLinks project={project} locale={locale} />
        {project.notes && (
          <details className="notes">
            <summary>{t('card.notes')}</summary>
            <dl>
              <div>
                <dt>{t('card.challenge')}</dt>
                <dd>{project.notes.challenge[locale]}</dd>
              </div>
              <div>
                <dt>{t('card.approach')}</dt>
                <dd>{project.notes.approach[locale]}</dd>
              </div>
              {project.notes.status && (
                <div>
                  <dt>{t('card.status')}</dt>
                  <dd>{project.notes.status[locale]}</dd>
                </div>
              )}
            </dl>
          </details>
        )}
      </div>
    </article>
  );
}
