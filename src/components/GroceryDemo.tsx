import { lazy, Suspense, useEffect, useState } from 'react';
import type { Locale } from '../types';

const Sample = lazy(() => import('../demos/GrocerySample'));

/** Stays out of sight until "Try sample demo" opens it, here or from the case study. */
export function GroceryDemo({ locale }: { locale: Locale }) {
  const tr = locale === 'tr';
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => {
      if (location.hash === '#grocery-demo') setOpen(true);
    };
    show();
    window.addEventListener('hashchange', show);
    return () => window.removeEventListener('hashchange', show);
  }, []);
  return (
    <details className="grocery-demo" id="grocery-demo" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>{tr ? 'Grocery örnek demosu' : 'Grocery sample demo'}</summary>
      {open && (
        <Suspense fallback={<p role="status">{tr ? 'Yükleniyor…' : 'Loading…'}</p>}>
          <Sample locale={locale} />
        </Suspense>
      )}
      <p className="grocery-demo__note">
        {tr
          ? 'Örnek verilerle küçük bir demo; uygulamanın öneri motorunu çalıştırmaz, beslenme önerisi değildir.'
          : 'A small demo with sample data; it does not run the app’s recommendation engine and is not nutrition advice.'}
      </p>
    </details>
  );
}
