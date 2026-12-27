import type { Level } from '../presentation/stage/scenes/chronobeatDisplay';
export type { Level };

export function tempo(taps: number[], now: number) {
  const previous = taps.at(-1);
  const recent = previous !== undefined && now - previous <= 3100 ? taps.slice(-5) : [];
  recent.push(now);
  const bpm = recent.length > 1 && now > recent[0]
    ? Math.max(20, Math.min(400, Math.round(60000 * (recent.length - 1) / (now - recent[0]))))
    : null;
  return { recent, bpm };
}

export function subOffset(k: number, division: number, swing: number) {
  return (division === 2 || division === 4) && k % 2
    ? (k - 1 + swing / 50) / division : k / division;
}

export const levels: Level[] = ['accent', 'medium', 'normal', 'mute'];
export function pattern(count: number): Level[] {
  return Array.from({ length: count }, (_, i) => i === 0 ? 'accent' : 'normal');
}

export type Hit = { at: number; high: boolean; gain: number; index: number; layer: number };
export function hits(rows: Level[][], division: number, swing: number, off: number[], gains = [100, 60, 100]) {
  const poly = rows.length === 2;
  const result: Hit[] = [];
  rows.forEach((row, layer) => row.forEach((level, index) => {
    const at = index / row.length;
    const gain = poly ? { accent: 1.08, medium: 0.88, normal: 0.8, mute: 0 }[level]
      : level === 'mute' ? 0 : gains[levels.indexOf(level)] / 100;
    result.push({ at, index, layer, gain, high: poly ? layer === 0 : level !== 'normal' });
    if (!poly) {
      for (let k = 1; k < division; k++) {
        if (!off.includes(index * division + k)) {
          result.push({ at: (index + subOffset(k, division, swing)) / row.length,
            index, layer, gain: 0.4, high: false });
        }
      }
    }
  }));
  result.sort((a, b) => a.at - b.at);
  if (poly) {
    for (let i = 1; i < result.length; i++) {
      const a = result[i - 1], b = result[i];
      if (a.at === b.at && a.gain && b.gain) {
        const scale = Math.max(a.gain, b.gain) / Math.hypot(a.gain, b.gain);
        a.gain *= scale;
        b.gain *= scale;
      }
    }
  }
  return result;
}

export type Phase = 'work' | 'break' | 'done';
export function nextPhase(phase: Phase, loop: number, loops: number, single: boolean) {
  if (single || phase === 'done' || (phase === 'break' && loop >= loops)) {
    return { phase: 'done' as const, loop };
  }
  return phase === 'work' ? { phase: 'break' as const, loop } : { phase: 'work' as const, loop: loop + 1 };
}

export function searchFiles(files: string[], query: string, locale: string) {
  const key = query.toLocaleLowerCase(locale);
  const starts = (file: string) => file.toLocaleLowerCase(locale).startsWith(key);
  return files.filter(file => file.toLocaleLowerCase(locale).includes(key))
    .sort((a, b) => Number(starts(b)) - Number(starts(a)));
}
