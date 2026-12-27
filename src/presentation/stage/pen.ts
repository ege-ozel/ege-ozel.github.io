import { PHONE_PX } from '../layout';
import { ramp } from '../timeline';
import { firstTip, onPage } from './poses';

/**
 * The pencil's path. It draws the phone in rows from top to bottom, then goes over it again and
 * turns the drawing into the real screen. The page's shader reveals up to the same place, so the
 * tip is always on the edge of what is done.
 */
export const ROWS_DRAWN = 12;
const BAND = PHONE_PX.h / ROWS_DRAWN;
const SKETCH = { from: 5.6, to: 7.2 };
const SCREEN = { from: 7.7, to: 11.82 };

const share = (t: number, span: { from: number; to: number }) => Math.min(1, Math.max(0, (t - span.from) / (span.to - span.from)));

/** Rows done so far, 0 to ROWS_DRAWN: the whole part counts rows, the rest is the way along one. */
export const sketchRows = (t: number) => share(t, SKETCH) * ROWS_DRAWN;
export const screenRows = (t: number) => share(t, SCREEN) * ROWS_DRAWN;

/** Page position of the tip after `rows` rows; rows run right, then left, and so on. */
export function tipPx(rows: number): [number, number] {
  const n = Math.min(ROWS_DRAWN - 1, Math.floor(rows));
  const along = rows - n;
  const x = n % 2 === 0 ? along : 1 - along;
  return [PHONE_PX.x + PHONE_PX.w * x, PHONE_PX.y + BAND * (n + along)];
}

type Point = [number, number, number];

/** From one point to another in an arc above the paper. */
function hop(a: Point, b: Point, k: number, height: number): Point {
  return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k + height * Math.sin(Math.PI * k)];
}

export interface Pen {
  tip: Point;
  /** Which way the pencil points from its tip. */
  toward: Point;
  visible: boolean;
}

export function penAt(t: number): Pen {
  const lean = ramp(t, 4.6, 5.6);
  const toward: Point = [0.6 - 0.05 * lean, 0.22 - 0.64 * lean, 0.62];
  let tip: Point;
  if (t < 4.6) tip = firstTip(t);
  else if (t < SKETCH.from) tip = hop(firstTip(4.6), onPage(...tipPx(0)), ramp(t, 4.6, SKETCH.from), 0.25);
  else if (t < SKETCH.to) tip = onPage(...tipPx(sketchRows(t)));
  else if (t < SCREEN.from) tip = hop(onPage(...tipPx(ROWS_DRAWN)), onPage(...tipPx(0)), ramp(t, SKETCH.to, SCREEN.from), 0.18);
  else if (t < SCREEN.to) tip = onPage(...tipPx(screenRows(t)));
  else {
    const away = onPage(...tipPx(ROWS_DRAWN));
    tip = hop(away, [2.9, -1.6, 1.3], ramp(t, SCREEN.to, 13.2), 0.2);
  }
  return { tip, toward, visible: t < 13.2 };
}
