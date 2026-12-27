export const modes = ['circle', 'line', 'poly', 'drums'] as const;
export type Display = typeof modes[number];
export type Ratio = readonly [number, number];
export type Voice = 'high' | 'low' | 'kick' | 'snare' | 'hat';

export interface Layer {
  voice: Voice;
  steps: string;
}

// Chronobeat's Rock example, one character per sixteenth. 2 is an accent.
const rock: Layer[] = [
  { voice: 'kick', steps: '2000000010100000' },
  { voice: 'snare', steps: '0000200000002000' },
  { voice: 'hat', steps: '2010201020102010' },
];
const standard: Layer[] = [{ voice: 'low', steps: '2111' }];
const patterns = Array.from({ length: 17 }, (_, n) => '2' + '1'.repeat(Math.max(0, n - 1)));

/** Line and Circle are two views of the same running beat. */
export function sameBeat(a: Display, b: Display): boolean {
  return a === b || ((a === 'line' || a === 'circle') && (b === 'line' || b === 'circle'));
}

export function rhythmAt(mode: Display, [a, b]: Ratio): Layer[] {
  if (mode === 'drums') return rock;
  if (mode !== 'poly') return standard;
  return [
    { voice: 'high', steps: patterns[a]! },
    { voice: 'low', steps: patterns[b]! },
  ];
}

/** Both the drawing and the audio use the same positions, in quarter beats. */
export function rhythmCues(layers: Layer[], from: number, to: number) {
  const hits: { at: number; sound: Voice; gain: number }[] = [];
  for (const { voice, steps } of layers) {
    const count = steps.length;
    for (let i = Math.floor(from * count / 4); i * 4 / count < to; i++) {
      if (i * 4 / count < from) continue;
      const level = steps[i % count];
      if (level === '0') continue;
      const sound = layers.length === 1 && level === '2' ? 'high' : voice;
      hits.push({ at: i * 4 / count, sound, gain: level === '2' ? 1 : 0.7 });
    }
  }
  hits.sort((a, b) => a.at - b.at);
  if (layers.length === 2) {
    for (let i = 1; i < hits.length; i++) {
      const a = hits[i - 1]!;
      const b = hits[i]!;
      if (a.at !== b.at) continue;
      const scale = Math.max(a.gain, b.gain) / Math.hypot(a.gain, b.gain);
      a.gain *= scale;
      b.gain *= scale;
    }
  }
  return hits;
}
