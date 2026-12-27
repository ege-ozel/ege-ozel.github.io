import { chooseMode } from '../src/presentation/boot';
import { describe, expect, it } from 'vitest';
import { lightAt } from '../src/presentation/light';
import { reduce } from '../src/presentation/player';
import { createGovernor } from '../src/presentation/quality';
import { CHUNK_MIB, CHUNKS, FILE_MIB, shareAt, shareState, timeForShare, dropShare } from '../src/presentation/share';
import { rhythmAt, rhythmCues } from '../src/presentation/rhythm';
import { cues, DURATION, ramp, sceneAt, scenes } from '../src/presentation/timeline';

describe('timeline', () => {
  it('fills the minute without gaps', () => {
    expect(scenes.map((s) => [s.id, s.start, s.end])).toEqual([
      ['closer', 0, 5], ['sketch', 5, 14], ['grocery', 14, 24], ['trackmesh', 24, 40],
      ['chronobeat', 40, 49], ['click', 49, 53], ['finale', 53, DURATION],
    ]);
    expect(scenes.map((s) => s.hold)).toEqual([3, 10, 20, 36.35, 45, 51, 58.5]);
    expect(sceneAt(24).id).toBe('trackmesh');
    expect(sceneAt(60).id).toBe('finale');
  });

  it('eases between two moments and stays flat outside them', () => {
    expect([ramp(1, 2, 4), ramp(3, 2, 4), ramp(9, 2, 4)]).toEqual([0, 0.5, 1]);
  });

  it('beats at 120 BPM and stops before the click', () => {
    const beats = cues.filter((c) => c.sound === 'beat' || c.sound === 'accent').map((c) => c.at);
    expect(beats[0]).toBe(41);
    expect(beats.at(-1)).toBe(48.5);
    beats.slice(1).forEach((at, i) => expect(at - beats[i]!).toBeCloseTo(0.5));
  });

  it('lists the sounds in the order they play', () => {
    expect(cues.map((c) => c.at)).toEqual(cues.map((c) => c.at).sort((a, b) => a - b));
  });
});

describe('TrackMesh model', () => {
  it('only sends the changed part inside Studio B, including its edges', () => {
    const b = { x: 100, y: 50, w: 80, h: 60 };
    for (const point of [{ x: 100, y: 50 }, { x: 180, y: 110 }]) {
      expect(shareState(dropShare(point, b))).toMatchObject({ travel: 1, sentMiB: 4, staying: 23 });
    }
    for (const point of [{ x: 99, y: 80 }, { x: 150, y: 111 }, null]) {
      expect(shareState(dropShare(point, b))).toMatchObject({ travel: 0, sentMiB: 0, staying: 23, tint: 1 });
    }
  });
  it('sends one 4 MiB chunk of a 96 MiB example', () => {
    expect(CHUNKS * CHUNK_MIB).toBe(FILE_MIB);
    expect([0.1, 0.3, 0.5, 0.65, 0.775, 0.95].map((p) => shareState(p).step)).toEqual([
      'folder', 'chunks', 'changed', 'signed', 'sending', 'review',
    ]);
    expect(shareState(0.6).sentMiB).toBe(0);
    expect(shareState(0.9)).toMatchObject({ sentMiB: 4, staying: 23, travel: 1 });
    expect(shareState(0.86).approved).toBe(false);
    expect(shareState(1).approved).toBe(true);
  });

  it('turns the slider into time and back', () => {
    expect(shareAt(25.5)).toBe(0);
    expect(shareAt(39.5)).toBe(1);
    expect(shareAt(timeForShare(0.775))).toBeCloseTo(0.775);
  });
});

describe('Chronobeat modes', () => {
  it('shares a four-beat cycle between two independent grids, including simultaneous hits', () => {
    const layers = rhythmAt('poly', [3, 4]);
    const hits = rhythmCues(layers, 0, 4);
    expect(hits.filter(h => h.sound === 'high').map(h => h.at)).toEqual([0, 4 / 3, 8 / 3]);
    expect(hits.filter(h => h.sound === 'low').map(h => h.at)).toEqual([0, 1, 2, 3]);
    expect([...rhythmCues(layers, 0, 2), ...rhythmCues(layers, 2, 4)]).toEqual(hits);
    expect(rhythmCues(rhythmAt('poly', [16, 2]), 0, 4)).toHaveLength(18);
  });

  it('keeps the standard beat for Line and Circle and plays the Rock steps for Drums', () => {
    const standard = rhythmCues(rhythmAt('circle', [3, 4]), 0, 4);
    expect(standard.map(h => h.sound)).toEqual(['high', 'low', 'low', 'low']);
    expect(rhythmCues(rhythmAt('line', [3, 4]), 0, 4)).toEqual(standard);
    const rock = rhythmCues(rhythmAt('drums', [3, 4]), 0, 4);
    expect(rock.filter(h => h.sound === 'kick').map(h => h.at)).toEqual([0, 2, 2.5]);
    expect(rock.filter(h => h.sound === 'snare').map(h => h.at)).toEqual([1, 3]);
    expect(rock.filter(h => h.sound === 'hat')).toHaveLength(8);
  });
});

it('follows the colour choreography', () => {
  const [gold, teal, white] = ['#f3a220', '#69d8cc', '#ffffff'];
  expect(lightAt(3).right).toBe(gold);
  expect(lightAt(20).right).toBe(gold);
  expect(lightAt(36).right).toBe(teal);
  expect(lightAt(45).right).toBe(gold);
  expect(lightAt(51).right).toBe(white);
  expect(lightAt(58.5)).toMatchObject({ left: teal, right: gold });
  expect(lightAt(40.7).rightPower).toBeLessThan(lightAt(45).rightPower / 2);
});

describe('player', () => {
  it('does not jump after a hidden tab', () => {
    expect(reduce({ t: 10, mode: 'playing' }, { type: 'tick', dt: 30 }).t).toBeCloseTo(10.1);
  });

  it('explores where it stands and continues from there', () => {
    const seeked = reduce(reduce({ t: 30, mode: 'playing' }, { type: 'explore' }), { type: 'seek', t: 33 });
    expect(seeked).toEqual({ t: 33, mode: 'exploring' });
    expect(reduce(seeked, { type: 'tick', dt: 0.05 }).t).toBe(33);
    expect(reduce(seeked, { type: 'resume' })).toEqual({ t: 33, mode: 'playing' });
    expect(reduce({ t: 59.99, mode: 'playing' }, { type: 'tick', dt: 0.05 })).toEqual({ t: 60, mode: 'ended' });
  });

  it('steps between scenes, stops at both ends and replays', () => {
    expect(reduce({ t: 20, mode: 'playing' }, { type: 'next' })).toEqual({ t: 24, mode: 'playing' });
    expect(reduce({ t: 20, mode: 'playing' }, { type: 'previous' })).toEqual({ t: 5, mode: 'playing' });
    expect(reduce({ t: 2, mode: 'playing' }, { type: 'previous' }).t).toBe(0);
    expect(reduce({ t: 58, mode: 'playing' }, { type: 'next' })).toEqual({ t: 60, mode: 'ended' });
    expect(reduce({ t: 60, mode: 'ended' }, { type: 'toggle' })).toEqual({ t: 0, mode: 'playing' });
    expect(reduce({ t: 5, mode: 'playing' }, { type: 'toggle' }).mode).toBe('paused');
  });

  it('lands where a scene is complete while the clock stands', () => {
    expect(reduce({ t: 7, mode: 'paused' }, { type: 'next' })).toEqual({ t: 20, mode: 'paused' });
    expect(reduce({ t: 20, mode: 'exploring' }, { type: 'previous' })).toEqual({ t: 10, mode: 'exploring' });
    expect(reduce({ t: 51, mode: 'paused' }, { type: 'next' })).toEqual({ t: 58.5, mode: 'paused' });
    expect(reduce({ t: 60, mode: 'ended' }, { type: 'previous' })).toEqual({ t: 51, mode: 'paused' });
  });

  it('takes over only while the thing to change is standing', () => {
    expect(reduce({ t: 14.2, mode: 'playing' }, { type: 'explore', within: [17.3, 23] })).toEqual({ t: 17.3, mode: 'exploring' });
    expect(reduce({ t: 23.6, mode: 'playing' }, { type: 'explore', within: [17.3, 23] }).t).toBe(23);
    expect(reduce({ t: 20, mode: 'playing' }, { type: 'explore', within: [17.3, 23] }).t).toBe(20);
  });
});

it('lowers quality after two slow seconds, then offers the video', () => {
  const g = createGovernor('high');
  const slow = () => {
    let last;
    for (let ms = 0; ms <= 2000; ms += 30) last = g.frame(30);
    return last;
  };
  expect(g.frame(200)).toBe('high'); // one hitch does not count
  expect([slow(), slow(), slow()]).toEqual(['medium', 'low', 'video']);
});

it('chooses how to show the presentation', () => {
  const best = { webgl2: true, saveData: false, reducedMotion: false };
  expect(chooseMode(best)).toBe('live');
  expect(chooseMode({ ...best, reducedMotion: true })).toBe('stills');
  expect(chooseMode({ ...best, webgl2: false, reducedMotion: true })).toBe('video');
  expect(chooseMode({ ...best, saveData: true })).toBe('video');
});
