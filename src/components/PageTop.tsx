import { profile } from '../data/profile';
import { createT } from '../i18n';
import { type PageId, pagePath } from '../pages';
import { locales, type Locale } from '../types';
import { Icon } from './Icon';
import { ThemeSwitch } from './ThemeSwitch';

/** The bar above every page but the portfolio: back link, theme and language. */
export function PageTop({ locale, page }: { locale: Locale; page: PageId }) {
  const t = createT(locale);
  return (
    <header className="cs-top">
      <a className="cs-top__home" href={pagePath('home', locale)}>
        <Icon name="arrowLeft" />
        <span className="cs-top__name">{profile.name} · </span>
        {t('case.back')}
      </a>
      <div className="prefs">
        <ThemeSwitch locale={locale} />
        <nav className="lang switch" aria-label={t('lang.label')}>
          <span className="switch__pill" aria-hidden="true" />
          {locales.map((code) => (
            <a
              key={code}
              href={pagePath(page, code)}
              hrefLang={code}
              lang={code}
              aria-current={code === locale ? 'page' : undefined}
            >
              {code.toUpperCase()}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
