/** Times are in seconds. The player, the video capture and the sound all read this file. */
export type SceneId = 'closer' | 'sketch' | 'grocery' | 'trackmesh' | 'chronobeat' | 'click' | 'finale';

export interface Scene {
  id: SceneId;
  start: number;
  end: number;
  /** The moment of the approved still frame, also shown when motion is reduced. */
  hold: number;
}

export const DURATION = 60;

export const scenes: readonly Scene[] = [
  { id: 'closer', start: 0, end: 5, hold: 3 },
  { id: 'sketch', start: 5, end: 14, hold: 10 },
  { id: 'grocery', start: 14, end: 24, hold: 20 },
  { id: 'trackmesh', start: 24, end: 40, hold: 36.35 },
  { id: 'chronobeat', start: 40, end: 49, hold: 45 },
  { id: 'click', start: 49, end: 53, hold: 51 },
  { id: 'finale', start: 53, end: DURATION, hold: 58.5 },
];

export function sceneAt(t: number): Scene {
  return scenes.find((s) => t < s.end) ?? scenes.at(-1)!;
}

/** 0 before `from`, 1 after `to`, smooth in between. */
export function ramp(t: number, from: number, to: number): number {
  const x = Math.min(1, Math.max(0, (t - from) / (to - from)));
  return x * x * (3 - 2 * x);
}

/** The pencil draws, and the drawing turns into the real screen, between these moments. */
export const DRAW_FROM = 5.6;
export const DRAW_TO = 12.6;

/** The metronome runs at 120 BPM from here, 16 beats. */
export const BEAT_START = 41;
export const BPM = 120;
const BEATS = 16;
/** The cursor presses the book. */
export const CLICK_AT = 50.4;

/**
 * The beat that is sounding and how far it has faded, 0 to 1. While the visitor plays with the
 * tempo it follows their clock; otherwise it is the sixteen beats of the timeline.
 */
export function beatAt({ t, bpm, beatTime }: { t: number; bpm: number; beatTime: number | null }, target = { index: 0, phase: 0 }): { index: number; phase: number } | null {
  const seconds = beatTime ?? t - BEAT_START;
  const beats = (seconds * bpm) / 60 + 1e-6;
  if (beats < 0 || (beatTime === null && beats >= BEATS)) return null;
  target.index = Math.floor(beats);
  target.phase = beats % 1;
  return target;
}

export type SoundId = 'pencil' | 'page' | 'chunk' | 'seal' | 'beat' | 'accent' | 'click';
export interface Cue {
  at: number;
  sound: SoundId;
}

const beats: Cue[] = Array.from({ length: BEATS }, (_, i) => ({
  at: BEAT_START + (i * 60) / BPM,
  sound: i % 4 === 0 ? 'accent' : 'beat',
}));

export const cues: readonly Cue[] = [
  ...[0.8, 2.4, 5.4, 7, 8.6, 10.2].map((at): Cue => ({ at, sound: 'pencil' })),
  { at: 24, sound: 'page' },
  ...[28.6, 29.2, 29.8, 30.4, 31, 31.6].map((at): Cue => ({ at, sound: 'chunk' })),
  { at: 35, sound: 'seal' },
  { at: 37.4, sound: 'chunk' },
  { at: 39.8, sound: 'page' },
  ...beats,
  { at: CLICK_AT, sound: 'click' },
  { at: 53, sound: 'page' },
];
