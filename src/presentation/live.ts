import type { Locale } from '../types';
import { createAudio } from './audio';
import { createOverlay } from './overlay';
import { type Action, type PlayerState, reduce } from './player';
import { createGovernor, type Tier } from './quality';
import { createStage } from './stage';
import type { PosterName } from './stage/poster';
import { sceneAt, scenes } from './timeline';
import { timeForShare } from './share';
import { sameBeat } from './rhythm';
import { startView, type View } from './view';

declare global {
  interface Window {
    /** Capture only (?capture=1): draws one moment. */
    __renderAt?: (t: number) => Promise<void>;
    /** Capture only: draws one arranged picture, without texts over it. */
    __renderPoster?: (name: PosterName) => Promise<void>;
  }
}

/** When the three phones and the dial are fully up, in seconds. */
const PHONES_STAND = [17.3, 23] as const;
const DIAL_STANDS = [41, 48.9] as const;

/** Eases towards a value and lands on it, so the camera never stops just short. */
const follow = (from: number, to: number, ease: number) => (Math.abs(to - from) < 0.002 ? to : from + (to - from) * ease);

/** Runs the scene inside an open dialog: time, input and drawing. */
export async function openLive(
  dialog: HTMLDialogElement,
  locale: Locale,
  options: {
    /** Show the recording from this second: the scene cannot go on, or the visitor `asked` for it. */
    toVideo(t: number, asked: boolean): void;
    /** Seven still pictures instead of motion, for people who asked for less of it. */
    stills?: boolean;
    capture?: boolean;
  },
): Promise<{ dispose(): void }> {
  const canvas = document.createElement('canvas');
  canvas.className = 'stage__canvas';
  const stills = options.stills === true;
  let state: PlayerState = stills ? { t: scenes[0]!.hold, mode: 'paused' } : { t: 0, mode: 'playing' };
  let view: View = { ...startView, t: state.t };
  // A phone gets warm at full quality long before it gets slow.
  const tier: Tier = !options.capture && matchMedia('(pointer: coarse)').matches ? 'medium' : 'high';
  const stage = await createStage(canvas, { locale, tier, onLost: () => options.toVideo(state.t, false) });
  const governor = createGovernor(tier);
  let drawn: Tier = tier;
  let slow = false;

  const audio = createAudio();
  const pointer: [number, number] = [0, 0];
  let hovering: string | null = null;
  // Milliseconds still to draw while nothing plays, so easing settles and an idle scene costs nothing.
  let pending = 0;
  const wake = () => {
    pending = 1500;
  };

  const refresh = () => overlay.update(state, view, stage.hotspots(), stage.labels(), stage.transfer());
  const dispatch = (action: Action) => {
    if (stills && (action.type === 'next' || action.type === 'previous')) {
      const i = scenes.indexOf(sceneAt(state.t)) + (action.type === 'next' ? 1 : -1);
      state = { t: scenes[Math.min(scenes.length - 1, Math.max(0, i))]!.hold, mode: 'paused' };
    } else state = reduce(state, action);
    // Playing on returns what the visitor changed to the timeline.
    if (state.mode === 'playing' || sceneAt(state.t).id !== 'chronobeat') {
      view = { ...view, bpm: startView.bpm, beatTime: null, display: 'circle', ratio: startView.ratio, cycle: startView.cycle };
    }
    view = { ...view, t: state.t, drag: null, front: state.mode === 'playing' ? 0 : view.front };
    wake();
    refresh();
  };
  const explore = (change: Partial<View>, within: readonly [number, number]) => {
    state = reduce(state, { type: 'explore', within });
    view = { ...view, ...change, t: state.t };
    audio.sync(state.t, false);
    if (view.beatTime !== null) audio.practice(view);
    wake();
    refresh();
  };
  const overlay = createOverlay(dialog, locale, {
    dispatch,
    setDrag(drag) {
      if (!view.drag) {
        state = reduce(state, { type: 'explore' });
        state = reduce(state, { type: 'seek', t: timeForShare(0.6) });
      }
      view = { ...view, drag, t: state.t };
      wake();
      refresh();
    },
    setDisplay(display, ratio = view.ratio) {
      const beatTime = sameBeat(view.display, display) ? view.beatTime ?? 0 : 0;
      explore({ display, ratio, cycle: beatTime === 0 ? ratio : view.cycle, beatTime }, DIAL_STANDS);
    },
    setBpm(bpm) {
      // Keep the place inside the beat, so the ring does not jump while the slider moves.
      const beats = ((view.beatTime ?? 0) * view.bpm) / 60;
      explore({ bpm, beatTime: (beats * 60) / bpm }, DIAL_STANDS);
    },
    setSound: (on) => audio.setOn(on),
    setFront: (front) => explore({ front }, PHONES_STAND),
    setHover(id) {
      hovering = id;
      wake();
    },
    toVideo: () => options.toVideo(state.t, true),
    close: () => dialog.close(),
  });
  dialog.prepend(canvas);
  dialog.querySelector('.stage__loading')?.remove();

  const resize = () => {
    stage.resize(dialog.clientWidth, dialog.clientHeight, devicePixelRatio);
    wake();
  };
  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(dialog);
  resize();

  if (options.capture) {
    // The capture script asks for one moment at a time; nothing moves by itself.
    dialog.classList.add('stage--capture');
    window.__renderAt = async (t) => {
      state = { t, mode: 'playing' };
      view = { ...startView, t };
      stage.render(view);
      refresh();
      await new Promise(requestAnimationFrame);
    };
    window.__renderPoster = async (name) => {
      dialog.querySelector('.ov')?.remove();
      stage.poster(name);
      await new Promise(requestAnimationFrame);
    };
    return { dispose: () => stage.dispose() };
  }

  let frame = 0;
  let last = performance.now();
  // The first frames compile shaders and upload pictures; they say nothing about speed.
  let warmup = 30;
  const loop = (time: number) => {
    frame = requestAnimationFrame(loop);
    const ms = time - last;
    last = time;
    const beating = state.mode === 'exploring' && sceneAt(state.t).id === 'chronobeat' && view.beatTime !== null;
    if (state.mode === 'playing') state = reduce(state, { type: 'tick', dt: ms / 1000 });
    audio.sync(state.t, state.mode === 'playing');
    if (state.mode !== 'playing' && !beating) {
      if (pending <= 0) return;
      // A stalled frame counts as a short one: at least a few are always drawn.
      pending -= Math.min(ms, 100);
    }

    const ease = 1 - Math.exp(-ms / 180);
    // The three weights always add up to one, so the screens trade places together.
    const shift = 1 - Math.exp(-ms / 110);
    const beatTime = beating ? view.beatTime! + Math.min(ms, 100) / 1000 : view.beatTime;
    const newBar = beating && Math.floor(beatTime! * view.bpm / 240) !== Math.floor(view.beatTime! * view.bpm / 240);
    view = {
      ...view,
      t: state.t,
      fronts: view.fronts.map((w, i) => w + ((i === view.front ? 1 : 0) - w) * shift) as View['fronts'],
      beatTime,
      cycle: newBar ? view.ratio : view.cycle,
      // The last card stays lit while its light fades.
      hover: hovering ?? view.hover,
      lit: hovering && hovering !== view.hover ? 0 : view.lit + ((hovering ? 1 : 0) - view.lit) * shift,
      pointer: [follow(view.pointer[0], pointer[0], ease), follow(view.pointer[1], pointer[1], ease)],
    };
    audio.practice(beating ? view : null);
    stage.render(view);
    refresh();

    if (warmup > 0) warmup -= 1;
    else if (!slow && ms < 1000) {
      const next = governor.frame(ms);
      if (next === 'video') {
        slow = true;
        overlay.showSlow();
      } else if (next !== drawn) {
        drawn = next;
        stage.setTier(next);
      }
    }
  };
  frame = requestAnimationFrame(loop);
  refresh();

  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch' || stills || view.drag) return;
    pointer[0] = (event.clientX / innerWidth) * 2 - 1;
    pointer[1] = 1 - (event.clientY / innerHeight) * 2;
    wake();
  };
  let touch: { id: number; x: number; y: number } | null = null;
  const onPointerDown = (event: PointerEvent) => {
    if (sceneAt(state.t).id === 'chronobeat' && view.beatTime === null) {
      explore({ beatTime: 0 }, DIAL_STANDS);
    }
    if (event.pointerType === 'touch') touch = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  /** In the click scene, pressing the book does what the cursor in the story does. */
  const pressBook = () => {
    if (sceneAt(state.t).id !== 'click') return;
    // Playing first: the last scene then builds up from its start.
    if (!stills) dispatch({ type: 'resume' });
    dispatch({ type: 'next' });
  };
  const onPointerUp = (event: PointerEvent) => {
    if (!touch || touch.id !== event.pointerId) {
      if (event.button === 0) pressBook();
      return;
    }
    const dx = event.clientX - touch.x;
    const dy = event.clientY - touch.y;
    touch = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) dispatch({ type: dx < 0 ? 'next' : 'previous' });
    else if (Math.hypot(dx, dy) < 12) pressBook();
  };
  const onKey = (event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const on = event.target instanceof Element ? event.target : null;
    if (event.key === ' ') {
      if (on?.closest('button, a, select')) return;
      event.preventDefault();
      dispatch({ type: 'toggle' });
    } else if ((event.key === 'ArrowRight' || event.key === 'ArrowLeft') && !on?.closest('input, select')) {
      event.preventDefault();
      dispatch({ type: event.key === 'ArrowRight' ? 'next' : 'previous' });
    }
  };
  dialog.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointerup', onPointerUp);
  dialog.addEventListener('keydown', onKey);

  return {
    dispose() {
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      audio.dispose();
      overlay.dispose();
      stage.dispose();
    },
  };
}
