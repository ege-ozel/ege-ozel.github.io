import { GroceryIntro } from './GroceryIntro';
import { lazy, Suspense, useEffect, useState } from 'react';
import type { Locale } from '../types';

const Sample = lazy(() => import('../demos/GrocerySample'));

export function GroceryDemo({ locale }: { locale: Locale }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const show = () => {
      if (location.hash === '#grocery-demo') setOpen(true);
    };
    show();
    window.addEventListener('hashchange', show);
    return () => window.removeEventListener('hashchange', show);
  }, []);
  return <details className="grocery-demo" id="grocery-demo" open={open}
    onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>{locale === 'tr' ? 'Grocery’yi dene' : 'Try Grocery'}</summary>
    {!open && <GroceryIntro locale={locale} />}
    {open && <Suspense fallback={<p role="status">{locale === 'tr' ? 'Yükleniyor…' : 'Loading…'}</p>}>
      <Sample locale={locale} />
    </Suspense>}
  </details>;
}
