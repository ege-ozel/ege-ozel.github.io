import { describe, expect, it } from 'vitest';
import { renderPage } from '../src/entry-server';
import { pagePath } from '../src/pages';
import { copy } from '../src/presentation/copy';

const en = renderPage('en', 'presentation');
const tr = renderPage('tr', 'presentation');

describe('presentation page', () => {
  it('has its own address in both languages', () => {
    expect(pagePath('presentation', 'en')).toBe('/presentation/');
    expect(pagePath('presentation', 'tr')).toBe('/tr/presentation/');
    expect(pagePath('grocery', 'tr')).toBe('/tr/projects/grocery/');
  });

  it('tells the whole story without script', () => {
    expect(tr.title).toBe('Ege Özel, bir dakikalık sunum');
    for (const text of ['Grocery', 'TrackMesh', 'Chronobeat', 'Ozan Özel', 'Erken önizleme 0.1.0', 'örnek dosya']) {
      expect(tr.html).toContain(text);
    }
    expect(en.html).toContain('Early preview 0.1.0');
    expect(tr.html).toContain('href="/cv/ege-ozel-cv-tr.pdf"');
  });

  it('links the video directly and keeps the start button hidden until script runs', () => {
    expect(tr.html).toMatch(/<a[^>]+data-present="video"[^>]+href="\/media\/presentation\/presentation-tr-16x9\.mp4"/);
    expect(en.html).toMatch(/<a[^>]+data-present="video"[^>]+href="\/media\/presentation\/presentation-en-16x9\.mp4"/);
    expect(tr.html).toMatch(/<button[^>]+data-present="start"[^>]+hidden/);
  });

  it('has the same keys in both languages', () => {
    expect(Object.keys(copy.tr).sort()).toEqual(Object.keys(copy.en).sort());
  });
});
