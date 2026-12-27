import { describe, expect, it } from 'vitest';
import { COLS, PAGE_W, pageGrid, pageHeight, ROWS, turnPage } from '../src/presentation/stage/leaf';
import { poseAt } from '../src/presentation/stage/poses';
import { penAt, ROWS_DRAWN, screenRows, sketchRows } from '../src/presentation/stage/pen';
import { scenes } from '../src/presentation/timeline';

const point = (pos: Float32Array, col: number, row: number) => {
  const i = (row * (COLS + 1) + col) * 3;
  return [pos[i]!, pos[i + 1]!, pos[i + 2]!] as const;
};

/** Length of the page's cross-section, along the paper. */
function pageWidth(pos: Float32Array, row: number): number {
  let sum = 0;
  for (let c = 1; c <= COLS; c++) {
    const [ax, , az] = point(pos, c - 1, row);
    const [bx, , bz] = point(pos, c, row);
    sum += Math.hypot(bx - ax, bz - az);
  }
  return sum;
}

describe('turning page', () => {
  it('stays one stiff sheet above the desk all the way over', () => {
    const flat = pageGrid();
    turnPage(flat, 0);
    const width = pageWidth(flat, 0);
    expect(width).toBeCloseTo(PAGE_W, 0);
    for (let p = 0; p <= 1.0001; p += 0.05) {
      const pos = pageGrid();
      turnPage(pos, p);
      for (const row of [0, Math.floor(ROWS / 2), ROWS]) expect(pageWidth(pos, row)).toBeCloseTo(width, 2);
      for (let i = 2; i < pos.length; i += 3) expect(pos[i]!).toBeGreaterThanOrEqual(0);
    }
  });

  it('starts as the right page and ends as the left one', () => {
    const pos = pageGrid();
    turnPage(pos, 0);
    const [x, , z] = point(pos, COLS, 0);
    expect(x).toBeCloseTo(PAGE_W, 1);
    expect(z).toBeCloseTo(pageHeight(PAGE_W), 1);
    turnPage(pos, 1);
    expect(point(pos, COLS, 0)[0]).toBeCloseTo(-x, 2);
    expect(point(pos, COLS, 0)[2]).toBeCloseTo(z, 2);
  });
});

describe('camera', () => {
  it('has a separate frame for a phone held upright', () => {
    for (const s of scenes) expect(poseAt(s.hold, 9 / 16)).not.toEqual(poseAt(s.hold, 16 / 9));
  });

  it('never jumps from one frame to the next', () => {
    for (const aspect of [16 / 9, 9 / 16]) {
      for (let t = 0; t < 60; t += 1 / 30) {
        const a = poseAt(t, aspect).position;
        const b = poseAt(t + 1 / 30, aspect).position;
        expect(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), `at ${t.toFixed(2)}`).toBeLessThan(0.35);
      }
    }
  });
});

describe('the pencil', () => {
  it('has finished the drawing before the real screen starts, and the screen by second 14', () => {
    expect(sketchRows(7.2)).toBe(ROWS_DRAWN);
    expect(screenRows(7.6)).toBe(0);
    expect(screenRows(14)).toBe(ROWS_DRAWN);
  });

  it('never jumps', () => {
    let last = penAt(0).tip;
    for (let t = 1 / 60; t < 13.2; t += 1 / 60) {
      const { tip } = penAt(t);
      expect(Math.hypot(tip[0] - last[0], tip[1] - last[1], tip[2] - last[2])).toBeLessThan(0.16);
      last = tip;
    }
  });
});
