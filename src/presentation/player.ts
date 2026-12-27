import { DURATION, sceneAt, scenes } from './timeline';

export type Mode = 'playing' | 'exploring' | 'paused' | 'ended';
export interface PlayerState {
  t: number;
  mode: Mode;
}
export type Action =
  | { type: 'tick'; dt: number }
  | { type: 'seek'; t: number }
  /** The visitor takes over; `within` is when the thing they change is standing. */
  | { type: 'explore'; within?: readonly [number, number] }
  | { type: 'resume' | 'toggle' | 'next' | 'previous' | 'replay' };

/** The longest step one frame may take, so a hidden or stalled tab never skips ahead. */
const MAX_STEP = 0.1;

/** Where next and previous land. A standing clock needs a complete picture; a running one shows it arrive. */
const landing = (scene: (typeof scenes)[number], mode: Mode) => (mode === 'playing' ? scene.start : scene.hold);

/** Moves to a time. Leaving the end does not start playing by itself. */
function goTo(t: number, mode: Mode): PlayerState {
  if (t >= DURATION) return { t: DURATION, mode: 'ended' };
  return { t: Math.max(0, t), mode: mode === 'ended' ? 'paused' : mode };
}

export function reduce(state: PlayerState, action: Action): PlayerState {
  switch (action.type) {
    case 'tick':
      return state.mode === 'playing' ? goTo(state.t + Math.min(action.dt, MAX_STEP), 'playing') : state;
    case 'seek':
      return goTo(action.t, state.mode);
    case 'explore': {
      const [from, to] = action.within ?? [0, DURATION];
      return { t: Math.min(to, Math.max(from, state.t)), mode: 'exploring' };
    }
    case 'resume':
      return state.t >= DURATION ? { t: 0, mode: 'playing' } : { t: state.t, mode: 'playing' };
    case 'toggle':
      return state.mode === 'playing' ? { t: state.t, mode: 'paused' } : reduce(state, { type: 'resume' });
    case 'replay':
      return { t: 0, mode: 'playing' };
    case 'next': {
      const scene = scenes[scenes.indexOf(sceneAt(state.t)) + 1];
      return goTo(scene ? landing(scene, state.mode) : DURATION, state.mode);
    }
    case 'previous': {
      const scene = scenes[scenes.indexOf(sceneAt(state.t)) - 1];
      return goTo(scene ? landing(scene, state.mode) : 0, state.mode);
    }
  }
}
