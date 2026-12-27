import { copy } from './copy';
import type { Locale } from '../types';

interface Session {
  dispose(): void;
}

/** The open presentation. Closing it before the scene has loaded marks it closed, so a late scene is thrown away. */
interface Opening {
  dialog: HTMLDialogElement;
  closed: boolean;
  session: Session | null;
}
let opening: Opening | null = null;

const locale = (): Locale => (document.documentElement.lang === 'tr' ? 'tr' : 'en');
const startButton = () => document.querySelector<HTMLButtonElement>('[data-present="start"]');

function openDialog(): Opening {
  const text = copy[locale()];
  const dialog = document.createElement('dialog');
  dialog.className = 'stage';
  dialog.setAttribute('aria-label', text.title);
  // Styled here as well, because the scene's own styles arrive with the scene.
  dialog.style.cssText =
    'position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;background:#0d0f12;color:#f2f2f5';
  dialog.innerHTML = `<p role="status" class="stage__loading" style="position:absolute;inset:0;display:grid;place-items:center">${text.loading}</p>`;
  document.body.append(dialog);
  const own: Opening = { dialog, closed: false, session: null };
  dialog.addEventListener('close', () => {
    own.closed = true;
    own.session?.dispose();
    dialog.remove();
    document.documentElement.style.overflow = '';
    if (opening === own) opening = null;
    startButton()?.focus();
  });
  document.documentElement.style.overflow = 'hidden';
  dialog.showModal();
  opening = own;
  return own;
}

async function start(capture = false): Promise<void> {
  if (opening) return;
  const own = openDialog();
  try {
    const { openLive } = await import('./live');
    if (own.closed) return;
    const session = await openLive(own.dialog, locale(), { capture, onLost: () => own.dialog.close() });
    if (own.closed) session.dispose();
    else own.session = session;
  } catch (error) {
    if (own.closed) return;
    console.warn('The presentation could not start.', error);
    own.dialog.close();
  }
}

export function boot(): void {
  // On the document, not on the button: the language switch rewrites the page's markup.
  document.addEventListener('click', (event) => {
    if (event.target instanceof Element && event.target.closest('[data-present="start"]')) void start();
  });
  const show = () => {
    const button = startButton();
    if (button) button.hidden = false;
  };
  show();
  // For scripts/presentation-capture.mjs.
  if (new URLSearchParams(location.search).has('capture')) void start(true);
  // The switch sets <html lang>, then puts back the prerendered `hidden`.
  new MutationObserver(show).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
}
