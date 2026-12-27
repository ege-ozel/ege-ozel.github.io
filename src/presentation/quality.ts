export type Tier = 'high' | 'medium' | 'low';

const lower = { high: 'medium', medium: 'low', low: 'video' } as const;
/** Two seconds of frames slower than this on average cost one tier. */
const SLOW_MS = 24;
const WINDOW_MS = 2000;

/** Watches frame times and answers which tier to draw, or 'video' when even the lowest is slow. */
export function createGovernor(tier: Tier): { frame(ms: number): Tier | 'video' } {
  let current: Tier | 'video' = tier;
  let total = 0;
  let count = 0;
  return {
    frame(ms) {
      total += ms;
      count += 1;
      if (total >= WINDOW_MS) {
        if (total / count > SLOW_MS && current !== 'video') current = lower[current];
        total = 0;
        count = 0;
      }
      return current;
    },
  };
}
