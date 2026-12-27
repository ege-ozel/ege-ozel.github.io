import { describe, expect, it } from 'vitest';
import { clipArgs, frameArgs, gifArgs, posterArgs } from '../scripts/video.mjs';

describe('video arguments', () => {
  it('cuts a silent, fast-start H.264 clip at the requested width', () => {
    const args: string[] = clipArgs({ input: 'in.mp4', output: 'out.mp4', start: 2, duration: 8, width: 1280 });
    expect(args).toEqual(
      expect.arrayContaining(['-ss', '2', '-t', '8', '-i', 'in.mp4', '-an', '-c:v', 'libx264', '-movflags', '+faststart', '-y', 'out.mp4']),
    );
    expect(args.join(' ')).toContain('scale=1280:-2');
    expect(args.join(' ')).toContain('-pix_fmt yuv420p');
  });

  it('grabs one poster frame', () => {
    expect(posterArgs({ input: 'in.mp4', output: 'p.png', at: 1.5 })).toEqual([
      '-ss', '1.5', '-i', 'in.mp4', '-frames:v', '1', '-y', 'p.png',
    ]);
  });

  it('builds a palette GIF', () => {
    expect(gifArgs({ input: 'in.mp4', output: 'o.gif', width: 640, fps: 12 }).join(' ')).toMatch(
      /fps=12,scale=640:-1.*palettegen.*paletteuse/,
    );
  });
});

describe('presentation video', () => {
  it('joins 60 frames a second into a video every phone can play', () => {
    const args: string[] = frameArgs({ pattern: 'f/%05d.jpg', fps: 60, output: 'out.mp4', width: 1280, rate: 30, bitrate: 700 });
    const line = args.join(' ');
    expect(line).toContain('-framerate 60 -i f/%05d.jpg');
    expect(line).toContain('-pix_fmt yuv420p');
    expect(line).toContain('+faststart');
    expect(line).toContain('scale=1280:-2,fps=30');
    expect(line).toContain('-b:v 700k');
    expect(line).not.toContain('aac');
    expect(args.at(-1)).toBe('out.mp4');
  });

  it('adds the sound track', () => {
    const line = frameArgs({ pattern: 'f/%05d.jpg', fps: 60, audio: 'a.wav', output: 'out.mp4', width: 1920 }).join(' ');
    expect(line).toContain('-i a.wav');
    expect(line).toContain('-c:a aac');
    expect(line).toContain('-crf 18');
  });
});
