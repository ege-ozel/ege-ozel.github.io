import { ramp } from './timeline';

/**
 * The TrackMesh scene's one number: sharing progress from 0 to 1. Every count, label and position
 * on screen comes from it. The example is a 96 MiB file whose edit changes a single 4 MiB chunk.
 */
export const CHUNKS = 24;
export const CHUNK_MIB = 4;
export const FILE_MIB = 96;
/** Index of the changed chunk, row by row in a 6 × 4 grid. */
export const CHANGED = 9;

export interface Point { x: number; y: number }
export interface Box extends Point { w: number; h: number }
export interface Transfer { part: Box; studio: Box }

/** A cancelled gesture or a miss puts the signed part back in A. */
export function dropShare(point: Point | null, b: Box): number {
  return point && point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h ? 1 : 0.6;
}

export type ShareStep = 'folder' | 'chunks' | 'changed' | 'signed' | 'sending' | 'review';

export interface ShareState {
  step: ShareStep;
  /** Each part of the movement, 0 to 1. */
  open: number;
  split: number;
  tint: number;
  seal: number;
  travel: number;
  sentMiB: 0 | 4;
  /** Chunks that do not have to travel. */
  staying: number;
  approved: boolean;
}

const steps: readonly { step: ShareStep; until: number }[] = [
  { step: 'folder', until: 0.2 },
  { step: 'chunks', until: 0.45 },
  { step: 'changed', until: 0.6 },
  { step: 'signed', until: 0.7 },
  { step: 'sending', until: 0.85 },
  { step: 'review', until: Infinity },
];

export function shareState(p: number): ShareState {
  return {
    step: steps.find((s) => p < s.until)!.step,
    open: ramp(p, 0, 0.2),
    split: ramp(p, 0.2, 0.45),
    tint: ramp(p, 0.45, 0.6),
    seal: ramp(p, 0.6, 0.7),
    travel: ramp(p, 0.7, 0.85),
    sentMiB: p >= 0.7 ? CHUNK_MIB : 0,
    staying: p < 0.45 ? CHUNKS : CHUNKS - 1,
    approved: p >= 0.93,
  };
}

/** The part of the TrackMesh scene the progress runs over: after the page turns, before the next. */
const FROM = 25.5;
const TO = 39.5;

export function shareAt(t: number): number {
  return Math.min(1, Math.max(0, (t - FROM) / (TO - FROM)));
}

export function timeForShare(p: number): number {
  return FROM + p * (TO - FROM);
}
