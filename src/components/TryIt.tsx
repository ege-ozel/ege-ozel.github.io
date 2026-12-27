import { lazy, Suspense, useState } from 'react';
import type { Locale, Project } from '../types';

const Demo = lazy(() => import('../demos/Demo'));

export function TryIt({ project, locale }: { project: Project; locale: Locale }) {
  const [open, setOpen] = useState(false);
  const label = locale === 'tr' ? 'Dene' : 'Try it';
  if (project.id === 'grocery') {
    return <a className="btn btn--small" href="#grocery-demo" onClick={() => {
      const panel = document.getElementById('grocery-demo');
      if (panel instanceof HTMLDetailsElement) panel.open = true;
    }}>{label}</a>;
  }
  if (project.id === 'trackmesh-film') return null;
  return <details className="trial" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary aria-label={label + ' · ' + project.title}>{label}</summary>
    {open && <Suspense fallback={<p role="status">{locale === 'tr' ? 'Yükleniyor…' : 'Loading…'}</p>}>
      <Demo id={project.id} locale={locale} />
    </Suspense>}
  </details>;
}
