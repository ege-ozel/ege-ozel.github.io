import { PAGE_PX, PHONE_PX } from '../layout';
import { PAGE_H, PAGE_W, pageHeight } from './leaf';
import { ramp } from '../timeline';

export interface Pose {
  position: [number, number, number];
  target: [number, number, number];
  /** Vertical field of view in degrees. */
  fov: number;
}

/** A point of a 1360 × 1760 page, on the open right-hand page. */
export function onPage(px: number, py: number): [number, number, number] {
  const x = (PAGE_W * px) / PAGE_PX.w;
  return [x, PAGE_H * (0.5 - py / PAGE_PX.h), pageHeight(x)];
}

/** Where the pencil's first line runs: the drawn phone's bottom edge. */
export const FIRST_LINE = { from: PHONE_PX.x + 60, to: PHONE_PX.x + PHONE_PX.w - 60, y: PHONE_PX.y + PHONE_PX.h };
/** How far the first line has got, 0 to 1. */
export const firstLineAt = (t: number) => ramp(t, 0.3, 4.6);
export function firstTip(t: number): [number, number, number] {
  return onPage(FIRST_LINE.from + (FIRST_LINE.to - FIRST_LINE.from) * firstLineAt(t), FIRST_LINE.y);
}

/** Time, camera position, target and lens (mm on a 36 mm wide frame). */
type Key = [t: number, px: number, py: number, pz: number, tx: number, ty: number, tz: number, lens: number];

const closer = (t: number, back: number, lens: number): Key => {
  const [x, y, z] = firstTip(t);
  return [t, x - 0.1 * back, y - 0.5 * back, z + 0.3 * back, x - 0.03, y + 0.035, z + 0.045, lens];
};

const landscape: readonly Key[] = [
  closer(0, 0.8, 62),
  closer(1.5, 0.9, 62),
  closer(3, 1, 62),
  closer(4.4, 1.25, 60),
  [6.3, 0.55, -2.75, 3.3, 0.88, -0.05, 0.12, 52],
  [10, 0.5, -2.55, 3.15, 0.9, -0.02, 0.12, 54],
  [13, 0.5, -2.75, 3.2, 0.86, -0.02, 0.2, 53],
  [16.2, -0.05, -4.45, 3.85, 0.06, 0.08, 0.55, 46],
  [20, -0.15, -4.55, 3.95, 0.06, 0.1, 0.6, 46],
  [23.5, -0.05, -4.5, 3.95, 0.06, 0.1, 0.6, 46],
  [26, 0.02, -4.9, 3.85, 0.02, 0.06, 0.56, 47],
  [36.35, 0.02, -4.9, 3.75, 0.02, 0.06, 0.6, 47],
  [39, 0.06, -4.8, 3.75, 0.04, 0.06, 0.6, 47],
  [41.5, -0.2, -4.7, 3.8, 0.06, 0.12, 0.6, 47],
  [45, -0.2, -4.55, 3.75, 0.06, 0.12, 0.6, 47],
  [48.5, -0.2, -4.5, 3.75, 0.08, 0.12, 0.58, 47],
  [51, -0.25, -3.3, 4.6, 0.14, 0.03, 0.1, 48],
  [52.4, -0.2, -3.2, 4.9, 0.14, 0.03, 0.1, 48],
  [55.6, 0.06, -1.8, 11.9, 0.08, 0, 0.1, 50],
  [58.5, 0.08, -1.7, 12.3, 0.08, 0, 0.1, 50],
  [60, 0.08, -1.7, 12.35, 0.08, 0, 0.1, 50],
];

// A phone held upright looks at one page at a time; the lens still counts the frame's width.
const portrait: readonly Key[] = [
  closer(0, 0.9, 70),
  closer(1.5, 1, 70),
  closer(3, 1.1, 70),
  closer(4.4, 1.4, 70),
  [6.3, 0.7, -2.7, 4, 0.84, 0, 0.12, 112],
  [10, 0.7, -2.5, 3.9, 0.84, 0, 0.12, 112],
  [13, 0.7, -2.7, 3.9, 0.84, 0, 0.2, 105],
  // First the phones, then the whole spread.
  [16.2, 0.75, -4.6, 4.3, 0.82, 0, 0.62, 98],
  [19, 0.75, -4.6, 4.3, 0.82, 0, 0.62, 98],
  [21, 0.05, -5.2, 5.2, 0.05, -0.1, 0.5, 64],
  [23.5, 0.05, -5.15, 5.2, 0.05, -0.1, 0.5, 64],
  [26, 0.02, -5.4, 5, 0.02, -0.15, 0.5, 64],
  [36.35, 0.02, -5.4, 4.9, 0.02, -0.15, 0.5, 64],
  [39, 0.02, -5.4, 4.9, 0.02, -0.15, 0.5, 64],
  [41.5, 0, -5.2, 5.1, 0.05, -0.1, 0.5, 64],
  [45, 0, -5.2, 5, 0.05, -0.1, 0.5, 64],
  [48.5, 0, -5.1, 5, 0.05, -0.1, 0.5, 64],
  [51, 0.2, -3.3, 5.2, 0.4, 0, 0.1, 74],
  [52.4, 0.2, -3.2, 5.5, 0.4, 0, 0.1, 74],
  [55.6, 0, -2.1, 12.2, 0, -0.25, 0.1, 97],
  [58.5, 0, -2, 12.5, 0, -0.25, 0.1, 97],
  [60, 0, -2, 12.5, 0, -0.25, 0.1, 97],
];

/** A smooth curve through the keys: the speed at each key is the average around it. */
function along(keys: readonly Key[], t: number): number[] {
  const last = keys.length - 1;
  if (t <= keys[0]![0]) return keys[0]!.slice(1);
  if (t >= keys[last]![0]) return keys[last]!.slice(1);
  const i = keys.findIndex((k) => k[0] > t) - 1;
  const a = keys[i]!;
  const b = keys[i + 1]!;
  const before = keys[Math.max(0, i - 1)]!;
  const after = keys[Math.min(last, i + 2)]!;
  const span = b[0] - a[0];
  const u = (t - a[0]) / span;
  const speed = (v: number, x: Key, m: Key, y: Key) => {
    const left = m === x ? 0 : (m[v]! - x[v]!) / (m[0] - x[0]);
    const right = m === y ? 0 : (y[v]! - m[v]!) / (y[0] - m[0]);
    // Rest where the direction changes, so the camera never swings past a key.
    return left * right <= 0 ? 0 : (2 * left * right) / (left + right);
  };
  return a.slice(1).map((from, k) => {
    const v = k + 1;
    const va = speed(v, before, a, b) * span;
    const vb = speed(v, a, b, after) * span;
    const u2 = u * u;
    const u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * from + (u3 - 2 * u2 + u) * va + (3 * u2 - 2 * u3) * b[v]! + (u3 - u2) * vb;
  });
}

export function poseAt(t: number, aspect: number): Pose {
  const upright = aspect < 1;
  const [px, py, pz, tx, ty, tz, lens] = along(upright ? portrait : landscape, t) as [number, number, number, number, number, number, number];
  // The approved frames are 16:9. Narrower windows keep their width, wider ones their height.
  const height = 18 / lens / Math.min(aspect, 16 / 9);
  return { position: [px, py, pz], target: [tx, ty, tz], fov: (2 * Math.atan(height) * 180) / Math.PI };
}
