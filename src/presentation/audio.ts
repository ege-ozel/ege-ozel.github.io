import { type Cue, cues, type SoundId } from './timeline';
import { rhythmAt, rhythmCues, sameBeat, type Voice } from './rhythm';
import type { View } from './view';

/**
 * Rimshot: gnuoctathorpe, freesound.org/s/404856. Hi-hat: Versilian Community Sample Library. Both
 * CC0, from Chronobeat's own kit. The rest is made by scripts/presentation-sounds.mjs.
 */
export const sounds: Record<SoundId, { url: string; gain: number }> = {
  pencil: { url: '/media/presentation/sounds/pencil.wav', gain: 0.16 },
  page: { url: '/media/presentation/sounds/page.wav', gain: 0.34 },
  chunk: { url: '/media/presentation/sounds/chunk.wav', gain: 0.3 },
  seal: { url: '/media/presentation/sounds/seal.wav', gain: 0.5 },
  click: { url: '/media/presentation/sounds/click.wav', gain: 0.42 },
  accent: { url: '/media/sounds/rimshot.wav', gain: 0.6 },
  beat: { url: '/media/sounds/hihat.wav', gain: 0.45 },
};

const ordered = [...cues].sort((a, b) => a.at - b.at);
/** Cues from one moment up to, but not including, another. */
export const cuesBetween = (from: number, to: number): Cue[] => ordered.filter(({ at }) => at >= from && at < to);

/** Sounds are handed to the audio clock this many seconds early, so a slow frame cannot delay them. */
const AHEAD = 0.2;

export interface Audio {
  setOn(on: boolean): void;
  /** Called every frame with the presentation's time. */
  sync(t: number, playing: boolean): void;
  practice(view: View | null): void;
  dispose(): void;
}

/** Nothing is created or fetched until sound is turned on. */
export function createAudio(): Audio {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  const buffers = new Map<SoundId | Voice, AudioBuffer>();
  const waiting = new Set<AudioBufferSourceNode>();
  let on = false;
  let last: number | null = null;
  let until = 0;

  let practice: View | null = null;
  let drumsLoaded = false;
  const play = (sound: SoundId | Voice, delay: number, level = 1) => {
    const buffer = buffers.get(sound);
    if (!context || !master || !buffer) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = level * (sound in sounds ? sounds[sound as SoundId].gain : 0.4);
    source.connect(gain).connect(master);
    source.addEventListener('ended', () => waiting.delete(source));
    waiting.add(source);
    source.start(context.currentTime + Math.max(0, delay));
  };
  const cancel = () => {
    for (const source of waiting) source.stop();
    waiting.clear();
    last = null;
    practice = null;
  };
  const settle = () => {
    if (!context || context.state === 'closed') return;
    if (on && !document.hidden) void context.resume();
    else {
      cancel();
      void context.suspend();
    }
  };
  document.addEventListener('visibilitychange', settle);

  const load = async (own: AudioContext, id: SoundId | Voice, url: string) => {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      const data = await response.arrayBuffer();
      if (own.state !== 'closed') buffers.set(id, await own.decodeAudioData(data));
    } catch (error) {
      console.warn('Some presentation sounds are missing.', error);
    }
  };

  // Chronobeat's built-in clicks, with the same 60 ms envelope and 12 ms decay.
  const click = (own: AudioContext, frequency: number) => {
    const rate = own.sampleRate;
    const buffer = own.createBuffer(1, Math.round(rate * 0.06), rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const fade = Math.min(1, (i + 1) / (rate * 0.0005), (data.length - i - 1) / (rate * 0.002));
      data[i] = 0.9 * fade * Math.exp(-i / (rate * 0.012)) * Math.sin(2 * Math.PI * frequency * i / rate);
    }
    return buffer;
  };

  return {
    setOn(next) {
      on = next;
      if (on && !context) {
        context = new AudioContext();
        master = context.createGain();
        master.connect(context.destination);
        // A sound that does not arrive stays silent; the picture goes on.
        for (const id of Object.keys(sounds) as SoundId[]) void load(context, id, sounds[id].url);
        buffers.set('high', click(context, 1760));
        buffers.set('low', click(context, 1320));
      }
      settle();
    },
    sync(t, playing) {
      if (!on || !playing) {
        if (last !== null) cancel();
        return;
      }
      if (practice) cancel();
      // A jump in time: what was planned no longer belongs here.
      if (last !== null && (t < last || t - last > 0.15)) cancel();
      if (last === null) until = t;
      last = t;
      for (const { at, sound } of cuesBetween(until, t + AHEAD)) play(sound, at - t);
      until = Math.max(until, t + AHEAD);
    },
    practice(view) {
      if (!view || view.beatTime === null || !on || !context || document.hidden) {
        if (practice) cancel();
        return;
      }
      if (view.display === 'drums' && !drumsLoaded) {
        drumsLoaded = true;
        for (const id of ['kick', 'snare', 'hat'] as const) void load(context, id, `/media/sounds/808-${id}.wav`);
      }
      const rate = view.bpm / 60;
      const now = view.beatTime * rate;
      const restart = !practice || practice.bpm !== view.bpm || practice.beatTime! > view.beatTime
        || !sameBeat(practice.display, view.display);
      if (restart) {
        cancel();
        until = now;
      }
      practice = view;
      // A Poly change takes effect at the boundary. The first hit of both layers is always shared.
      const end = now + AHEAD * rate;
      if (end <= until) return;
      const layers = rhythmAt(view.display, view.cycle);
      const boundary = (Math.floor(now / 4) + 1) * 4;
      // At most 16 pulses per bar, so the second hit can never precede this limit.
      const horizon = view.display === 'poly' ? Math.min(end, boundary + 0.125) : end;
      for (const hit of rhythmCues(layers, until, horizon)) {
        play(hit.sound, (hit.at - now) / rate, hit.gain);
      }
      until = horizon;
    },
    dispose() {
      document.removeEventListener('visibilitychange', settle);
      if (context) {
        cancel();
        void context.close();
      }
    },
  };
}
