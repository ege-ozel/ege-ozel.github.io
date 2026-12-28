import { createT } from '../i18n';
import type { Locale } from '../types';
import { Icon } from './Icon';

/**
 * Phones: a small button at the bottom right that leads back to the start of a long page. It needs
 * no script: its rail begins below the first screen and the button sticks to the bottom of the
 * window while the rail is in view (see nav.css).
 */
export function ToTop({ locale }: { locale: Locale }) {
  const t = createT(locale);
  return (
    <div className="to-top">
      <a href="#top" aria-label={t('nav.top')} title={t('nav.top')}>
        <Icon name="arrowUp" />
      </a>
    </div>
  );
}
