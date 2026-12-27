import { statSync } from 'node:fs';
import { expect, it } from 'vitest';
import { cuesBetween, sounds } from '../src/presentation/audio';
import { cues } from '../src/presentation/timeline';

it('hands every cue out exactly once while the clock runs', () => {
  const given = [];
  let until = 0;
  for (let t = 0; t <= 60; t += 1 / 60) {
    given.push(...cuesBetween(until, t + 0.2));
    until = t + 0.2;
  }
  expect(given).toEqual([...cues].sort((a, b) => a.at - b.at));
});

it('ships every sound the timeline names, in at most 150 KB of its own', () => {
  for (const { sound } of cues) expect(sounds[sound].url).toMatch(/\.wav$/);
  const size = (url: string) => statSync(new URL(`../public${url}`, import.meta.url)).size;
  const own = Object.values(sounds).map((s) => s.url).filter((url) => url.includes('/presentation/'));
  expect(own.reduce((sum, url) => sum + size(url), 0)).toBeLessThanOrEqual(150 * 1024);
});
