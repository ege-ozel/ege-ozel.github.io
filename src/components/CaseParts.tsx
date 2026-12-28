import { contact } from '../data/groceryCase';
import { profile } from '../data/profile';
import { createT } from '../i18n';
import { pagePath } from '../pages';
import type { Locale } from '../types';
import { ExternalLink } from './ExternalLink';
import { Icon } from './Icon';

/** A connection in a case study's diagram: what it carries, a line with an arrowhead, and a light running along it. */
export function Wire({ label }: { label: string }) {
  return (
    <li className="cs-wire" aria-hidden="true">
      <span className="cs-wire__label">{label}</span>
      <span className="cs-wire__line">
        <span className="cs-wire__track">
          <span className="cs-wire__run" />
        </span>
      </span>
    </li>
  );
}

/** The closing text and contact buttons, the same on every case study. */
export function CaseContact({ locale }: { locale: Locale }) {
  const t = createT(locale);
  const newTab = ` (${t('link.newTab')})`;
  return (
    <>
      <p className="cs-prose">{contact.body[locale]}</p>
      <ul className="actions">
        <li>
          <a className="btn btn--primary" href={`mailto:${profile.email}`}>
            {t('link.email')}: {profile.email}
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
          <a className="btn" href={profile.publicCv[locale]} type="application/pdf">
            {t('link.cv')}
          </a>
        </li>
      </ul>
    </>
  );
}

export function CaseFooter({ locale }: { locale: Locale }) {
  const t = createT(locale);
  return (
    <footer className="cs-footer">
      <a href={pagePath('home', locale)}>
        <Icon name="arrowLeft" /> {t('case.back')}
      </a>
      <span>{t('footer.note')}</span>
    </footer>
  );
}
