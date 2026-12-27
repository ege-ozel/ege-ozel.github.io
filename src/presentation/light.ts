/** The two light colours and white; which one leads tells the scenes apart. */
export const GOLD = '#f3a220';
export const TEAL = '#69d8cc';
export const WHITE = '#ffffff';
const WARM = '#ffe2b8';
const COOL = '#e4fbf6';

export interface Light {
  key: string;
  keyPower: number;
  left: string;
  leftPower: number;
  right: string;
  rightPower: number;
}

type Frame = Light & { t: number };
const at = (t: number, key: string, keyPower: number, left: string, leftPower: number, right: string, rightPower: number): Frame => ({
  t, key, keyPower, left, leftPower, right, rightPower,
});

const frames: readonly Frame[] = [
  at(0, GOLD, 0.9, GOLD, 0.3, GOLD, 0.8),
  at(4, WARM, 1, GOLD, 0.5, GOLD, 0.9),
  at(7, WARM, 1, GOLD, 0.6, GOLD, 0.6),
  at(9.5, WARM, 1, GOLD, 0.5, TEAL, 0.9),
  at(12, WARM, 1, GOLD, 0.4, TEAL, 0.8),
  at(15.5, WARM, 1, GOLD, 0.3, GOLD, 1),
  at(23.5, WARM, 1, GOLD, 0.3, GOLD, 1),
  at(25.5, COOL, 0.9, TEAL, 0.5, TEAL, 1),
  at(39, COOL, 0.9, TEAL, 0.5, TEAL, 1),
  // The room darkens before the metronome's first beat.
  at(40.5, WARM, 0.25, GOLD, 0.05, GOLD, 0.15),
  at(40.9, WARM, 0.25, GOLD, 0.05, GOLD, 0.15),
  at(41.3, WARM, 0.85, GOLD, 0.35, GOLD, 1.1),
  at(48.8, WARM, 0.85, GOLD, 0.35, GOLD, 1.1),
  // Colour drains until the click lets it go again.
  at(50, WHITE, 1, WHITE, 0.3, WHITE, 0.3),
  at(52, WHITE, 1, WHITE, 0.3, WHITE, 0.3),
  at(54.5, WHITE, 0.9, TEAL, 1, GOLD, 1),
  at(60, WHITE, 0.9, TEAL, 1, GOLD, 1),
];

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function mix(a: string, b: string, k: number): string {
  const to = channels(b);
  return `#${channels(a).map((v, i) => Math.round(v + (to[i]! - v) * k).toString(16).padStart(2, '0')).join('')}`;
}

export function lightAt(t: number): Light {
  const next = frames.findIndex((f) => f.t > t);
  if (next === 0) return frames[0]!;
  if (next < 0) return frames.at(-1)!;
  const a = frames[next - 1]!;
  const b = frames[next]!;
  const k = (t - a.t) / (b.t - a.t);
  const between = (x: number, y: number) => x + (y - x) * k;
  return {
    key: mix(a.key, b.key, k),
    keyPower: between(a.keyPower, b.keyPower),
    left: mix(a.left, b.left, k),
    leftPower: between(a.leftPower, b.leftPower),
    right: mix(a.right, b.right, k),
    rightPower: between(a.rightPower, b.rightPower),
  };
}
