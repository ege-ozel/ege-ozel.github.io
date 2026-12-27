import type { Locale } from '../types';
import { copy } from './copy';

interface Session {
  dispose(): void;
}

/** The open presentation. Closing it before the scene has loaded marks it closed, so a late scene is thrown away. */
interface Opening {
  dialog: HTMLDialogElement;
  closed: boolean;
  /** Shows the recording now; a scene that arrives later is thrown away. */
  video: boolean;
  session: Session | null;
}
let opening: Opening | null = null;

const locale = (): Locale => (document.documentElement.lang === 'tr' ? 'tr' : 'en');
const pageButton = (name: 'start' | 'video') => document.querySelector<HTMLElement>(`[data-present="${name}"]`);

export type ShowMode = 'live' | 'stills' | 'video';
export function chooseMode(env: { webgl2: boolean; saveData: boolean; reducedMotion: boolean }): ShowMode {
  if (env.saveData || !env.webgl2) return 'video';
  return env.reducedMotion ? 'stills' : 'live';
}
const wantsLessMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const videoShape = () => (innerHeight > innerWidth ? '9x16' : '16x9');
const savesData = () => (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
const readMode = () =>
  chooseMode({
    webgl2: document.createElement('canvas').getContext('webgl2') !== null,
    saveData: savesData(),
    reducedMotion: wantsLessMotion(),
  });

function openDialog(from: 'start' | 'video'): Opening {
  const text = copy[locale()];
  const dialog = document.createElement('dialog');
  dialog.className = 'stage';
  dialog.setAttribute('aria-label', text.title);
  // Styled here as well, because the scene's own styles arrive with the scene.
  dialog.style.cssText =
    'position:fixed;inset:0;width:100vw;height:100dvh;max-width:none;max-height:none;margin:0;padding:0;border:0;overflow:hidden;background:#0d0f12;color:#f2f2f5';
  dialog.innerHTML = `<p role="status" class="stage__loading" style="position:absolute;inset:0;display:grid;place-items:center">${text.loading}</p>`;
  document.body.append(dialog);
  const own: Opening = { dialog, closed: false, video: false, session: null };
  dialog.addEventListener('close', () => {
    own.closed = true;
    own.session?.dispose();
    dialog.remove();
    document.documentElement.style.overflow = '';
    if (opening === own) opening = null;
    pageButton(from)?.focus();
  });
  document.documentElement.style.overflow = 'hidden';
  dialog.showModal();
  opening = own;
  return own;
}

/**
 * Replaces whatever the dialog shows with the recording, from the same second on. It starts by
 * itself, except for people who want less motion and did not ask for the video.
 */
function showVideo(own: Opening, from = 0, asked = false): void {
  if (own.closed || own.video) return;
  own.video = true;
  own.session?.dispose();
  const text = copy[locale()];
  const video = document.createElement('video');
  video.controls = true;
  video.playsInline = true;
  // Silent until asked, as in the live scene.
  video.muted = true;
  video.src = `/media/presentation/presentation-${locale()}-${videoShape()}.mp4`;
  video.setAttribute('aria-label', text.title);
  video.style.cssText = 'width:100%;height:100%;object-fit:contain';
  video.addEventListener(
    'loadedmetadata',
    () => {
      if (from > 0) video.currentTime = Math.min(from, video.duration - 0.1);
      // A browser that refuses to start by itself still shows the controls.
      if (asked || !wantsLessMotion()) video.play().catch(() => {});
    },
    { once: true },
  );
  const close = document.createElement('button');
  close.type = 'button';
  close.dataset.control = 'close';
  close.setAttribute('aria-label', text.close);
  close.title = text.close;
  close.innerHTML =
    '<svg viewBox="0 0 16 16" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="m4 4 8 8m0-8-8 8"/></svg>';
  close.style.cssText =
    'position:absolute;top:max(12px,env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right));display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;border-radius:50%;background:rgb(16 15 14 / .8);color:#f2f2f5;cursor:pointer';
  close.addEventListener('click', () => own.dialog.close());
  own.session = {
    dispose() {
      video.pause();
      video.removeAttribute('src');
      video.load();
    },
  };
  own.dialog.replaceChildren(video, close);
  video.addEventListener('error', () => {
    if (own.closed) return;
    const message = document.createElement('div');
    message.setAttribute('role', 'alert');
    message.style.cssText = 'position:absolute;inset:0;display:grid;place-content:center;justify-items:center;gap:16px;padding:72px 24px;text-align:center';
    const said = document.createElement('p');
    said.textContent = text.videoFailed;
    const read = document.createElement('button');
    read.type = 'button';
    read.className = 'btn btn--primary';
    read.textContent = text.toWritten;
    read.addEventListener('click', () => {
      // After the first listener, which gives the page back its scrolling and focus.
      own.dialog.addEventListener('close', () => document.getElementById('presentation-written')?.scrollIntoView(), { once: true });
      own.dialog.close();
    });
    message.append(said, read);
    video.replaceWith(message);
    read.focus();
  });
  video.focus();
}

async function start(capture = false): Promise<void> {
  if (opening) return;
  const mode = readMode();
  const own = openDialog('start');
  if (mode === 'video') {
    showVideo(own);
    return;
  }
  try {
    const { openLive } = await import('./live');
    if (own.closed) return;
    const session = await openLive(own.dialog, locale(), {
      capture,
      stills: mode === 'stills',
      toVideo: (t, asked) => showVideo(own, t, asked),
    });
    if (own.closed || own.video) session.dispose();
    else own.session = session;
  } catch (error) {
    console.warn('The scene could not start; showing the video.', error);
    showVideo(own);
  }
}

export function boot(): void {
  // On the document, not on the button: the language switch rewrites the page's markup.
  document.addEventListener('click', (event) => {
    if (!(event.target instanceof Element)) return;
    if (event.target.closest('[data-present="start"]')) void start();
    // Opening the file in a new tab or saving it still works as with any link.
    else if (event.target.closest('[data-present="video"]') && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      if (!opening) showVideo(openDialog('video'), 0, true);
    }
  });
  const show = () => {
    const button = pageButton('start');
    if (button) button.hidden = savesData();
    // The page is written with the wide file; an upright screen opens the other one.
    const link = pageButton('video');
    const size = link?.querySelector<HTMLElement>('[data-size-upright]');
    if (link && size) {
      const shape = videoShape();
      link.setAttribute('href', `/media/presentation/presentation-${locale()}-${shape}.mp4`);
      size.textContent = (shape === '9x16' ? size.dataset.sizeUpright : size.dataset.sizeWide) ?? '';
    }
  };
  show();
  addEventListener('resize', show);
  // For scripts/presentation-capture.mjs.
  if (new URLSearchParams(location.search).has('capture')) void start(true);
  // The switch sets <html lang>, then puts back the prerendered `hidden`.
  new MutationObserver(show).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
}
