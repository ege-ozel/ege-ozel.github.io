import { type Cue, cues, type SoundId } from './timeline';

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
  /** One beat now, while the visitor sets the tempo. */
  beat(accent: boolean): void;
  dispose(): void;
}

/** Nothing is created or fetched until sound is turned on. */
export function createAudio(): Audio {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  const buffers = new Map<SoundId, AudioBuffer>();
  const waiting = new Set<AudioBufferSourceNode>();
  let on = false;
  let last: number | null = null;
  let until = 0;

  const play = (sound: SoundId, delay: number) => {
    const buffer = buffers.get(sound);
    if (!context || !master || !buffer) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const gain = context.createGain();
    gain.gain.value = sounds[sound].gain;
    source.connect(gain).connect(master);
    source.addEventListener('ended', () => waiting.delete(source));
    waiting.add(source);
    source.start(context.currentTime + Math.max(0, delay));
  };
  const cancel = () => {
    for (const source of waiting) source.stop();
    waiting.clear();
    last = null;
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

  const load = async (own: AudioContext) => {
    await Promise.all(
      (Object.keys(sounds) as SoundId[]).map(async (id) => {
        const response = await fetch(sounds[id].url);
        if (!response.ok) throw new Error(`${sounds[id].url}: ${response.status}`);
        const data = await response.arrayBuffer();
        if (own.state !== 'closed') buffers.set(id, await own.decodeAudioData(data));
      }),
    );
  };

  return {
    setOn(next) {
      on = next;
      if (on && !context) {
        context = new AudioContext();
        master = context.createGain();
        master.connect(context.destination);
        // A sound that does not arrive stays silent; the picture goes on.
        load(context).catch((error: unknown) => console.warn('Some presentation sounds are missing.', error));
      }
      settle();
    },
    sync(t, playing) {
      if (!on || !playing) {
        if (last !== null) cancel();
        return;
      }
      // A jump in time: what was planned no longer belongs here.
      if (last !== null && (t < last || t - last > 0.15)) cancel();
      if (last === null) until = t;
      last = t;
      for (const { at, sound } of cuesBetween(until, t + AHEAD)) play(sound, at - t);
      until = Math.max(until, t + AHEAD);
    },
    beat(accent) {
      if (on) play(accent ? 'accent' : 'beat', 0);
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
