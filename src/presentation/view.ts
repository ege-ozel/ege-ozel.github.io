import type { Tier } from './quality';

/** Everything a frame is drawn from. The same view always gives the same picture. */
export interface View {
  t: number;
  bpm: number;
  /** Seconds since the first beat while the visitor plays with the tempo; null follows the timeline. */
  beatTime: number | null;
  /** The Grocery screen in front: 0 list, 1 meal plan, 2 suggestions. */
  front: 0 | 1 | 2;
  /** How far each Grocery screen is in front, 0 to 1; eased while they change places. */
  fronts: [number, number, number];
  /** -1 to 1 across and up the window, eased. */
  pointer: [number, number];
}

export const startView: View = { t: 0, bpm: 120, beatTime: null, front: 0, fronts: [1, 0, 0], pointer: [0, 0] };

/** A link that lies over something in the scene, in CSS pixels. */
export interface Hotspot {
  id: string;
  href: string;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/** A small text that follows something in the scene, in CSS pixels. */
export interface Label {
  id: string;
  text: string;
  x: number;
  y: number;
  opacity: number;
  bright?: boolean;
}

export interface Stage {
  render(view: View): void;
  resize(width: number, height: number, dpr: number): void;
  setTier(tier: Tier): void;
  hotspots(): Hotspot[];
  labels(): Label[];
  dispose(): void;
}
