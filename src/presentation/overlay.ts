import type { Locale } from '../types';
import { copy } from './copy';
import './overlay.css';
import type { Action, PlayerState } from './player';
import { CHANGED, CHUNKS, dropShare, shareAt, shareState, timeForShare, type Point, type Transfer } from './share';
import { modes, type Display, type Ratio } from './rhythm';
import { beatAt, DRAW_FROM, DRAW_TO, ramp, type SceneId, sceneAt, scenes } from './timeline';
import type { Hotspot, Label, View } from './view';

export interface Handlers {
  dispatch(action: Action): void;
  setBpm(bpm: number): void;
  setDisplay(display: Display, ratio?: Ratio): void;
  setDrag(point: Point): void;
  setFront(front: 0 | 1 | 2): void;
  /** The project link under the pointer or the focus; null when it leaves. */
  setHover(id: string | null): void;
  setSound(on: boolean): void;
  toVideo(): void;
  close(): void;
}

export interface Overlay {
  update(state: PlayerState, view: View, hotspots: Hotspot[], labels: Label[], transfer: Transfer | null): void;
  /** Says the scene is slow here; the video is offered next to it. */
  showSlow(): void;
  dispose(): void;
}

/** Same grid and stroke as src/components/Icon.tsx, as plain markup. */
const icons = {
  previous: '<path d="M10 3.5 5.5 8l4.5 4.5"/>',
  next: '<path d="M6 3.5 10.5 8 6 12.5"/>',
  close: '<path d="m4 4 8 8m0-8-8 8"/>',
  play: '<path fill="currentColor" d="M5 3.2v9.6a.6.6 0 0 0 .9.5l7.6-4.8a.6.6 0 0 0 0-1L5.9 2.7a.6.6 0 0 0-.9.5Z"/>',
  pause: '<path fill="currentColor" d="M4.5 3h2v10h-2zm5 0h2v10h-2z"/>',
  muted: '<path fill="currentColor" d="M2.5 6h2.2L8 3.2v9.6L4.7 10H2.5z"/><path d="m10.5 6.2 3.6 3.6m0-3.6-3.6 3.6"/>',
  sound: '<path fill="currentColor" d="M2.5 6h2.2L8 3.2v9.6L4.7 10H2.5z"/><path d="M10.4 5.8a3.2 3.2 0 0 1 0 4.4m1.8-6.2a5.8 5.8 0 0 1 0 8"/>',
  replay: '<path d="M3 8a5 5 0 1 0 1.6-3.7L3 5.8M3 2.7v3.1h3.1"/>',
};
const icon = (name: keyof typeof icons) => `<svg class="icon" viewBox="0 0 16 16" aria-hidden="true">${icons[name]}</svg>`;

/** Creates an element with attributes, properties and children. */
function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attributes: Record<string, string> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}

export function createOverlay(root: HTMLElement, locale: Locale, handlers: Handlers): Overlay {
  const c = copy[locale];
  const { dispatch } = handlers;

  // Writes to the page only when a value changed; update() runs every frame.
  const seen = new Map<string, unknown>();
  const changed = (key: string, value: unknown) => {
    if (seen.get(key) === value) return false;
    seen.set(key, value);
    return true;
  };

  const button = (name: keyof typeof icons, label: string, onClick: () => void) => {
    const node = el('button', { type: 'button', class: 'ov-btn', 'aria-label': label, title: label });
    node.innerHTML = icon(name);
    node.addEventListener('click', onClick);
    return node;
  };
  const toggle = button('pause', c.pause, () => dispatch({ type: 'toggle' }));
  const sound = button('muted', c.soundOn, () => {
    const on = sound.getAttribute('aria-pressed') !== 'true';
    sound.innerHTML = icon(on ? 'sound' : 'muted');
    sound.setAttribute('aria-pressed', String(on));
    sound.title = on ? c.soundOff : c.soundOn;
    handlers.setSound(on);
  });
  sound.dataset.control = 'sound';
  sound.setAttribute('aria-pressed', 'false');
  // A pressed state needs a name that does not change with it.
  sound.setAttribute('aria-label', c.sound);
  const next = button('next', c.next, () => dispatch({ type: 'next' }));
  next.dataset.control = 'next';
  const controls = el(
    'div',
    { class: 'ov-controls' },
    button('previous', c.previous, () => dispatch({ type: 'previous' })),
    toggle,
    next,
    sound,
    button('close', c.close, handlers.close),
  );

  const segments = scenes.map((s) => el('span', { 'data-scene': s.id }, el('i')));
  const progress = el('div', { class: 'ov-progress', 'aria-hidden': 'true' }, ...segments);
  const title = el('p', { class: 'ov-title', 'data-for': 'closer' }, c.closer);
  const resume = el('button', { type: 'button', class: 'ov-pill', 'data-control': 'resume', hidden: '' });
  resume.innerHTML = `${icon('play')}<span>${c.resume}</span>`;
  resume.addEventListener('click', () => dispatch({ type: 'resume' }));
  // Seen from this close only the tip is sharp.
  const blur = el('div', { class: 'ov-blur', 'aria-hidden': 'true' });
  const labelLayer = el('div', { class: 'ov-labels', 'aria-hidden': 'true' });
  const chips = el('div', { class: 'ov-chips' });
  const linkLayer = el('nav', { class: 'ov-links', 'aria-label': c.projects }, chips);

  /** A slider that takes over the scene: the first touch stops the clock. */
  const slider = (control: string, label: string, min: number, max: number, step: number, onInput: (value: number) => void) => {
    const input = el('input', {
      type: 'range', class: 'ov-range', 'data-control': control, 'aria-label': label,
      min: String(min), max: String(max), step: String(step),
    });
    input.addEventListener('input', () => onInput(Number(input.value)));
    return input;
  };
  const seekTo = (t: number) => {
    dispatch({ type: 'explore' });
    dispatch({ type: 'seek', t });
  };

  const drawing = slider('drawing', c.drawing, 0, 1, 0.005, (v) => seekTo(DRAW_FROM + v * (DRAW_TO - DRAW_FROM)));
  const share = slider('share', c.sharing, 0, 1, 0.005, (v) => seekTo(timeForShare(v)));
  const tempo = slider('tempo', c.tempo, 60, 180, 1, handlers.setBpm);
  const tempoValue = el('output', { class: 'ov-value' });
  const modeButton = el('button', { type: 'button', class: 'ov-tempo', 'aria-label': c.modes, title: c.modes, 'aria-controls': 'ov-modes' });
  const tempoTitle = el('p', {}, c.tempo);
  const tabs = modes.map(mode => {
    const tab = el('button', { type: 'button', class: 'ov-tab', 'data-display': mode }, c[mode]);
    tab.addEventListener('click', () => handlers.setDisplay(mode));
    return tab;
  });
  const bar = el('div', { id: 'ov-modes', class: 'ov-modes', role: 'group', 'aria-label': c.modes, hidden: '' }, ...tabs);
  const counts = ['A', 'B'].map(name => {
    const select = el('select', { 'aria-label': `${c.rhythm} ${name}`, 'data-rhythm': name });
    for (let n = 2; n <= 16; n++) select.append(el('option', { value: String(n) }, String(n)));
    select.addEventListener('change', () => {
      const ratio: [number, number] = [Number(counts[0]!.value), Number(counts[1]!.value)];
      handlers.setDisplay('poly', ratio);
    });
    return select;
  });
  const poly = el('div', { class: 'ov-poly', hidden: '' }, 'A', counts[0]!, 'B', counts[1]!);
  const reveal = () => {
    if (bar.hidden) handlers.setDisplay('circle');
  };
  modeButton.addEventListener('pointerdown', reveal);
  modeButton.addEventListener('click', () => {
    reveal();
    tabs.find(tab => tab.getAttribute('aria-pressed') === 'true')?.focus();
  });
  tempo.addEventListener('pointerdown', reveal);
  tempo.addEventListener('focus', reveal);
  const shareTitle = el('p', { class: 'ov-panel__title' });
  const part = el('button', { type: 'button', class: 'ov-part', 'data-control': 'part', 'aria-label': c.sendPart, title: c.movePart, hidden: '' });
  const target = el('div', { class: 'ov-target', hidden: '' });
  let transfer: Transfer | null = null;
  let pointerId: number | null = null;
  const point = (event: PointerEvent) => ({ x: event.clientX, y: event.clientY });
  part.addEventListener('pointerdown', event => {
    if (event.button !== 0 || pointerId !== null || !transfer) return;
    event.preventDefault();
    pointerId = event.pointerId;
    part.setPointerCapture(pointerId);
    handlers.setDrag(point(event));
    announce.textContent = c.movePart;
  });
  part.addEventListener('pointermove', event => {
    if (event.pointerId === pointerId) handlers.setDrag(point(event));
  });
  const finish = (event: PointerEvent) => {
    if (event.pointerId !== pointerId || !transfer) return;
    pointerId = null;
    const p = dropShare(event.type === 'pointerup' ? point(event) : null, transfer.studio);
    seekTo(timeForShare(p));
    announce.textContent = p === 1 ? c.delivered : c.returned;
  };
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) part.addEventListener(type, finish);
  part.addEventListener('click', event => {
    if (event.detail !== 0 || (event instanceof PointerEvent && event.pointerType)) return;
    seekTo(timeForShare(1));
    share.focus();
    announce.textContent = c.delivered;
  });
  const cells = Array.from({ length: CHUNKS }, () => el('i'));
  const screens = ([[c.screenList, 0], [c.screenPlan, 1], [c.screenSuggestions, 2]] as const).map(([label, front]) => {
    const node = el('button', { type: 'button', class: 'ov-tab', 'data-front': String(front) }, label);
    node.addEventListener('click', () => handlers.setFront(front));
    return node;
  });

  const panel = (scene: SceneId, ...children: Node[]) => el('div', { class: `ov-panel ov-panel--${scene}`, 'data-for': scene, hidden: '' }, ...children);
  const head = (...children: Node[]) => el('div', { class: 'ov-panel__head' }, ...children);
  const panels = [
    panel('sketch', drawing),
    panel('grocery', ...screens),
    panel(
      'trackmesh',
      head(shareTitle, el('p', { class: 'ov-note' }, c.example)),
      el('div', { class: 'ov-cells', 'aria-hidden': 'true' }, ...cells),
      share,
      el('p', { class: 'ov-note' }, c.trackmeshNote),
    ),
    panel('chronobeat', bar, poly, head(tempoTitle, tempoValue, modeButton), tempo),
  ];

  const slow = el('div', { class: 'ov-slow', role: 'status', hidden: '' }, el('span', {}, c.slow));
  const toVideo = el('button', { type: 'button', class: 'ov-tab', 'data-control': 'to-video' }, c.video);
  toVideo.addEventListener('click', handlers.toVideo);
  const dismiss = button('close', c.dismiss, () => hide(slow));
  dismiss.dataset.control = 'dismiss';
  slow.append(toVideo, dismiss);
  const announce = el('p', { class: 'sr-only', 'aria-live': 'polite' });
  const layer = el('div', { class: 'ov' }, blur, title, labelLayer, linkLayer, target, part, ...panels, resume, slow, progress, controls, announce);
  root.tabIndex = -1;
  root.append(layer);
  root.focus();

  const spoken: Record<SceneId, string> = {
    closer: c.closer,
    sketch: c.drawing,
    grocery: `Grocery. ${c.groceryText} ${c.groceryNote}`,
    trackmesh: `TrackMesh. ${c.trackmeshText} ${c.trackmeshNote}. ${c.example}.`,
    chronobeat: `Chronobeat. ${c.chronobeatText} ${c.chronobeatNote}`,
    click: c.tapBook,
    finale: `Ege Özel. ${c.projects}`,
  };
  const stepText = (p: number) => {
    const { step } = shareState(p);
    return { folder: c.folder, chunks: c.chunks, changed: c.changed, signed: c.signed, sending: c.sent, review: c.review }[step];
  };
  const setSlider = (input: HTMLInputElement, value: number, text: string) => {
    const at = `${((value - Number(input.min)) / (Number(input.max) - Number(input.min))) * 100}%`;
    if (changed(input.dataset.control! + '-text', text)) input.setAttribute('aria-valuetext', text);
    if (!changed(input.dataset.control!, at)) return;
    if (document.activeElement !== input || Math.abs(Number(input.value) - value) > Number(input.step)) input.value = String(value);
    input.style.setProperty('--at', at);
  };

  /** Hides a part. Focus inside it goes to the dialog, or the keys would stop working. */
  const hide = (node: HTMLElement) => {
    if (node.contains(document.activeElement)) root.focus();
    node.hidden = true;
  };

  const labelNodes = new Map<string, HTMLElement>();
  const linkNodes = new Map<string, HTMLAnchorElement>();

  return {
    update(state, view, hotspots, labels, zones) {
      const scene = sceneAt(state.t);
      transfer = scene.id === 'trackmesh' ? zones : null;
      if (!view.drag) pointerId = null;
      if (!transfer) hide(part);
      else {
        if (part.hidden) part.hidden = false;
        const { x, y, w, h } = transfer.part;
        const bounds = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
        if (changed('part', bounds)) part.style.cssText = bounds;
      }
      if (changed('dragging', !!view.drag && !!transfer)) target.hidden = !view.drag || !transfer;
      if (view.drag && transfer) {
        const { x, y, w, h } = transfer.studio;
        const bounds = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`;
        if (changed('target', bounds)) target.style.cssText = bounds;
        target.classList.toggle('is-over', dropShare(view.drag, transfer.studio) === 1);
      }
      if (changed('t', state.t.toFixed(1))) root.dataset.t = state.t.toFixed(1);
      if (changed('scene', scene.id)) {
        root.dataset.scene = scene.id;
        announce.textContent = spoken[scene.id];
        title.hidden = scene.id !== 'closer';
        for (const p of panels) {
          if (p.dataset.for === scene.id) p.hidden = false;
          else hide(p);
        }
      }
      if (changed('mode', state.mode)) {
        root.dataset.mode = state.mode;
        const [name, label] =
          state.mode === 'playing' ? (['pause', c.pause] as const) : state.mode === 'ended' ? (['replay', c.replay] as const) : (['play', c.play] as const);
        toggle.innerHTML = icon(name);
        toggle.setAttribute('aria-label', label);
        toggle.title = label;
        if (state.mode === 'exploring') resume.hidden = false;
        else hide(resume);
      }
      const sharp = ramp(state.t, 3.8, 5.4);
      if (changed('blur', sharp)) {
        blur.style.opacity = String(1 - sharp);
        blur.hidden = sharp === 1;
      }
      scenes.forEach((s, i) => {
        const done = Math.min(1, Math.max(0, (state.t - s.start) / (s.end - s.start)));
        if (changed(`progress${i}`, Math.round(done * 500))) segments[i]!.style.setProperty('--done', String(done));
      });

      if (scene.id === 'sketch') {
        const v = Math.min(1, Math.max(0, (state.t - DRAW_FROM) / (DRAW_TO - DRAW_FROM)));
        setSlider(drawing, v, `${Math.round(v * 100)}%`);
      } else if (scene.id === 'grocery') {
        if (changed('front', view.front)) {
          for (const tab of screens) tab.setAttribute('aria-pressed', String(tab.dataset.front === String(view.front)));
        }
      } else if (scene.id === 'trackmesh') {
        const p = shareAt(state.t);
        const text = view.drag ? c.movePart : stepText(p);
        setSlider(share, p, text);
        if (changed('step', text)) shareTitle.textContent = text;
        const { tint, split } = shareState(p);
        if (changed('split', split > 0.5)) cells.forEach((cell) => cell.classList.toggle('is-on', split > 0.5));
        if (changed('tint', tint > 0.5)) cells[CHANGED]!.classList.toggle('is-changed', tint > 0.5);
      } else if (scene.id === 'chronobeat') {
        if (changed('bar', state.mode === 'playing')) {
          if (state.mode === 'playing') hide(bar);
          else bar.hidden = false;
          modeButton.setAttribute('aria-expanded', String(!bar.hidden));
        }
        if (changed('display', view.display)) {
          poly.hidden = view.display !== 'poly';
          tempoTitle.textContent = view.display === 'drums' ? 'Rock' : c.tempo;
          tabs.forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.display === view.display)));
          root.dataset.display = view.display;
        }
        if (changed('ratio', view.ratio)) counts.forEach((input, i) => input.value = String(view.ratio[i]));
        setSlider(tempo, view.bpm, `${view.bpm} BPM`);
        if (changed('bpm', view.bpm)) tempoValue.textContent = `${view.bpm} BPM`;
      }

      const beat = scene.id === 'chronobeat' ? beatAt(view) : null;
      if (changed('beat', beat?.index)) root.dataset.beat = String(beat?.index ?? '');

      for (const label of labels) {
        let node = labelNodes.get(label.id);
        if (!node) {
          node = el('span', { class: label.bright ? 'ov-label ov-label--bright' : 'ov-label', 'data-id': label.id }, label.text);
          labelNodes.set(label.id, node);
          labelLayer.append(node);
        }
        node.style.transform = `translate(${label.x.toFixed(1)}px, ${label.y.toFixed(1)}px) translate(-50%, -50%)`;
        node.style.opacity = label.opacity.toFixed(2);
      }
      for (const [id, node] of labelNodes) if (!labels.some((l) => l.id === id)) node.style.opacity = '0';

      for (const spot of hotspots) {
        let node = linkNodes.get(spot.id);
        if (!node) {
          node = el('a', { class: 'ov-link', href: spot.href, 'data-id': spot.id, 'aria-label': spot.label });
          if (/^https?:/.test(spot.href)) {
            node.target = '_blank';
            node.rel = 'noopener noreferrer';
          }
          for (const type of ['pointerenter', 'focus']) node.addEventListener(type, () => handlers.setHover(spot.id));
          for (const type of ['pointerleave', 'blur']) node.addEventListener(type, () => handlers.setHover(null));
          linkNodes.set(spot.id, node);
          linkLayer.append(node);
        }
        node.hidden = false;
        // Turning the phone moves a link between the scene and the row.
        if (node.classList.contains('ov-chip') !== Boolean(spot.chip)) {
          node.classList.toggle('ov-chip', spot.chip);
          node.textContent = spot.chip ? spot.label : '';
          node.style.cssText = '';
          if (spot.chip) chips.append(node);
          else chips.after(node);
        }
        if (spot.chip) continue;
        node.style.cssText = `left:${spot.x.toFixed(1)}px;top:${spot.y.toFixed(1)}px;width:${spot.w.toFixed(1)}px;height:${spot.h.toFixed(1)}px`;
      }
      for (const [id, node] of linkNodes) if (!node.hidden && !hotspots.some((h) => h.id === id)) hide(node);
    },
    showSlow() {
      slow.hidden = false;
    },
    dispose() {
      layer.remove();
    },
  };
}
