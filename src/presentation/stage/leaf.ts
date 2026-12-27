/**
 * The paper's shape, without three.js. One unit is 10 cm; the book lies open with its gutter on
 * x = 0, z points up from the desk.
 */
export const PAGE_W = 1.7;
export const PAGE_H = 2.2;
export const COLS = 56;
export const ROWS = 10;

/** Height of an open page at distance |x| from the gutter. */
export function pageHeight(x: number): number {
  const t = Math.min(Math.abs(x) / PAGE_W, 1);
  return 0.05 + 0.16 * (1 - Math.exp(-9 * t)) - 0.055 * t ** 1.6;
}

/** Columns lie closer together near the gutter, where the page bends. */
export const columnX = (col: number) => PAGE_W * (col / COLS) ** 1.5;
export const rowY = (row: number) => PAGE_H * (row / ROWS - 0.5);

/** Positions of the open right-hand page. */
export function pageGrid(): Float32Array {
  const positions = new Float32Array((COLS + 1) * (ROWS + 1) * 3);
  for (let row = 0, i = 0; row <= ROWS; row++) {
    for (let col = 0; col <= COLS; col++, i += 3) {
      positions[i] = columnX(col);
      positions[i + 1] = rowY(row);
      positions[i + 2] = pageHeight(columnX(col));
    }
  }
  return positions;
}

// The open page as short straight pieces: how long each is and which way it points.
const pieces = Array.from({ length: COLS }, (_, i) => {
  const dx = columnX(i + 1) - columnX(i);
  const dz = pageHeight(columnX(i + 1)) - pageHeight(columnX(i));
  return { length: Math.hypot(dx, dz), angle: Math.atan2(dz, dx), at: (columnX(i) + columnX(i + 1)) / 2 / PAGE_W };
});

/**
 * Writes a page that has turned from the right (0) to the left (1). Every piece keeps its length
 * and only changes direction, so the paper bends but never stretches.
 */
export function turnPage(positions: Float32Array, progress: number): void {
  const p = Math.min(1, Math.max(0, progress));
  for (let row = 0, i = 0; row <= ROWS; row++) {
    // The far corner is picked up a little earlier than the near one.
    const lead = 0.1 * (row / ROWS - 0.5) * Math.sin(Math.PI * p);
    let x = 0;
    let z = pageHeight(0);
    for (let col = 0; col <= COLS; col++, i += 3) {
      positions[i] = x;
      positions[i + 1] = rowY(row);
      positions[i + 2] = z;
      const piece = pieces[col];
      if (!piece) continue;
      const turned = Math.PI * Math.min(1, Math.max(0, p + lead));
      // The free edge leads while the page is lifted and trails while it falls.
      const curl = 0.9 * Math.sin(2 * Math.PI * p) * piece.at;
      const angle = piece.angle * (1 - p) + (turned - piece.angle * p) + curl;
      x += Math.cos(angle) * piece.length;
      z += Math.sin(angle) * piece.length;
    }
  }
}
