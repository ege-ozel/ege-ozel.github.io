import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { projects } from '../src/data/projects';
import Demo from '../src/demos/Demo';
import GrocerySample from '../src/demos/GrocerySample';
import { hits, nextPhase, pattern, searchFiles, subOffset, tempo } from '../src/demos/logic';

describe('Chronobeat', () => {
  it('averages recent taps, resets after a gap and clamps tempo', () => {
    expect(tempo([0, 500], 1000).bpm).toBe(120);
    expect(tempo([0], 3101).bpm).toBeNull();
    expect(tempo([0], 100).bpm).toBe(400);
    expect(tempo([0, 500, 1000, 1500, 2000, 2500], 3000).recent).toHaveLength(6);
  });
  it('swings only eighths and sixteenths and skips disabled clicks', () => {
    expect(subOffset(1, 2, 75)).toBe(.75);
    expect(subOffset(3, 4, 75)).toBe(.875);
    expect(subOffset(1, 3, 75)).toBe(1 / 3);
    expect(hits([pattern(4)], 2, 50, [1]).map(h => h.at)).toEqual([0, .25, .375, .5, .625, .75, .875]);
  });
  it('schedules both layers across one shared cycle with equal power at the downbeat', () => {
    const events = hits([pattern(3), pattern(4)], 1, 50, []);
    expect(events.map(h => h.at)).toEqual([0, 0, .25, 1 / 3, .5, 2 / 3, .75]);
    expect(Math.hypot(events[0].gain, events[1].gain)).toBeCloseTo(1.08);
  });
});

it('completes the final break and stops a single timer without a break', () => {
  expect(nextPhase('work', 1, 2, false)).toEqual({ phase: 'break', loop: 1 });
  expect(nextPhase('break', 1, 2, false)).toEqual({ phase: 'work', loop: 2 });
  expect(nextPhase('break', 2, 2, false).phase).toBe('done');
  expect(nextPhase('work', 1, 2, true).phase).toBe('done');
});

it('ranks prefix matches first and preserves order within groups', () => {
  const files = ['Studio Bass', 'Bass Notes', 'Bass', 'Drums'];
  expect(searchFiles(files, 'bass', 'en')).toEqual(['Bass Notes', 'Bass', 'Studio Bass']);
  expect(searchFiles(['İz', 'Işık'], 'i', 'tr')).toEqual(['İz']);
});

it.each(['en', 'tr'] as const)('renders the sample and every app demo in %s', locale => {
  const label = locale === 'en' ? 'Demo with sample data' : 'Örnek verilerle demo';
  const grocery = renderToStaticMarkup(<GrocerySample locale={locale} />);
  expect(grocery).toContain(label);
  expect(grocery).toContain(locale === 'en' ? 'Nutrition' : 'Besin değerleri');
  for (const project of projects) {
    if (project.id === 'grocery' || project.id === 'trackmesh-film') continue;
    const html = renderToStaticMarkup(<Demo id={project.id} locale={locale} />);
    expect(html).toContain(label);
    expect(html).toContain('<button');
    expect(html).not.toContain('undefined');
  }
});
