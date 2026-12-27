// Usage: npm run presentation-sounds
// Makes the presentation's short sounds from arithmetic, no recordings: mono, 22.05 kHz WAV files in
// public/media/presentation/sounds/. mixTrack() lays them on the timeline for the videos.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { root } from './check-kit.mjs';

const RATE = 22050;
const out = join(root, 'public/media/presentation/sounds');

/** Repeatable noise, -1 to 1. */
function noise(seed) {
  let a = seed;
  return () => (a = (a * 16807) % 2147483647) / 1073741823.5 - 1;
}
/** A one-pole filter pair: keeps what lies between two frequencies. */
function band(low, high) {
  const k = (f) => 1 - Math.exp((-2 * Math.PI * f) / RATE);
  let a = 0;
  let b = 0;
  return (x, lo = low, hi = high) => {
    a += k(hi) * (x - a);
    b += k(lo) * (a - b);
    return a - b;
  };
}
const make = (seconds, at) => Float32Array.from({ length: Math.round(seconds * RATE) }, (_, i) => at(i / RATE));
/** Rises in `attack` seconds, then falls away. */
const hit = (t, attack, decay) => Math.min(1, t / attack) * Math.exp(-Math.max(0, t - attack) / decay);

const recipes = {
  // Graphite on rough paper: three strokes.
  pencil() {
    const random = noise(11);
    const grain = noise(5);
    const filter = band(1400, 5200);
    return make(1.1, (t) => {
      const stroke = Math.max(0, Math.sin(Math.PI * ((t / 1.1) * 3 % 1))) ** 0.7;
      return filter(random() * (0.6 + 0.4 * Math.abs(grain()))) * stroke * Math.min(1, (1.1 - t) * 8);
    });
  },
  // A page: a rising rustle, then it lands.
  page() {
    const random = noise(23);
    const filter = band(500, 3000);
    return make(0.95, (t) => {
      const sweep = Math.sin(Math.PI * Math.min(1, t / 0.8)) ** 1.6;
      const land = t > 0.7 ? hit(t - 0.7, 0.004, 0.05) : 0;
      return filter(random(), 400 + 900 * t, 2200 + 4200 * sweep) * (0.75 * sweep + 0.6 * land);
    });
  },
  // A small block set down.
  chunk() {
    const random = noise(31);
    const filter = band(300, 2600);
    return make(0.16, (t) => 0.7 * Math.sin(2 * Math.PI * (420 - 700 * t) * t) * hit(t, 0.002, 0.028) + 0.5 * filter(random()) * hit(t, 0.001, 0.014));
  },
  // A stamp in wax.
  seal() {
    const random = noise(47);
    const filter = band(120, 1100);
    return make(0.42, (t) => 0.9 * Math.sin(2 * Math.PI * (96 + 60 * Math.exp(-t * 30)) * t) * hit(t, 0.004, 0.09) + 0.5 * filter(random()) * hit(t, 0.006, 0.05));
  },
  click() {
    const random = noise(59);
    const filter = band(1800, 7000);
    return make(0.12, (t) => {
      const down = hit(t, 0.0006, 0.006);
      const up = t > 0.07 ? 0.55 * hit(t - 0.07, 0.0006, 0.005) : 0;
      return filter(random()) * (down + up) + 0.35 * Math.sin(2 * Math.PI * 1900 * t) * (down + up);
    });
  },
};

function wav(samples, rate, channels = 1) {
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + samples.length * 2, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(channels, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * channels * 2, 28);
  head.writeUInt16LE(channels * 2, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(samples.length * 2, 40);
  return Buffer.concat([head, Buffer.from(Int16Array.from(samples, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767)).buffer)]);
}

/** Reads a 16-bit WAV as one channel. */
function readWav(buffer) {
  let at = 12;
  let format;
  while (at < buffer.length) {
    const id = buffer.toString('latin1', at, at + 4);
    const size = buffer.readUInt32LE(at + 4);
    if (id === 'fmt ') format = { channels: buffer.readUInt16LE(at + 10), rate: buffer.readUInt32LE(at + 12), bits: buffer.readUInt16LE(at + 22) };
    if (id === 'data') {
      if (format.bits !== 16) throw new Error(`Only 16-bit WAV files, not ${format.bits}`);
      const frames = size / 2 / format.channels;
      return { rate: format.rate, samples: Float32Array.from({ length: frames }, (_, i) => buffer.readInt16LE(at + 8 + i * 2 * format.channels) / 32768) };
    }
    at += 8 + size + (size % 2);
  }
  throw new Error('No sound data in the file');
}

/** Lays every cue on one 48 kHz track, at the same loudness as in the browser. */
export async function mixTrack({ cues, sounds, duration, output }) {
  const rate = 48000;
  const track = new Float32Array(duration * rate);
  const loaded = {};
  for (const [id, { url }] of Object.entries(sounds)) loaded[id] = readWav(await readFile(join(root, 'public', url)));
  for (const { at, sound } of cues) {
    const { samples, rate: own } = loaded[sound];
    const start = Math.round(at * rate);
    for (let i = 0; i < (samples.length * rate) / own && start + i < track.length; i++) {
      const p = (i * own) / rate;
      const k = Math.floor(p);
      track[start + i] += (samples[k] + ((samples[k + 1] ?? 0) - samples[k]) * (p - k)) * sounds[sound].gain;
    }
  }
  await writeFile(output, wav(track, rate));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await mkdir(out, { recursive: true });
  let total = 0;
  for (const [name, recipe] of Object.entries(recipes)) {
    const samples = recipe();
    const peak = samples.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
    const file = wav(samples.map((v) => (v / peak) * 0.9), RATE);
    await writeFile(join(out, `${name}.wav`), file);
    total += file.length;
  }
  console.log(`${Object.keys(recipes).length} sounds, ${(total / 1024).toFixed(0)} KB → ${out}`);
}
