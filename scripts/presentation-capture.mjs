// Usage: npm run build, then
//   npm run presentation-capture -- compare [scene numbers, e.g. 1,2]   next to the approved frames
//   npm run presentation-capture -- frames 14,15.5,17 [--upright]       any moments, as one sheet
//   npm run presentation-capture -- video --from 0 --to 24 --fps 30 --out clip.mp4 [--upright]
//   npm run presentation-capture -- pictures                  the written page's pictures
//   npm run presentation-capture -- poster products|name [--size 2400x1350] [--out file.png]
// Draws moments of the built presentation through ?capture=1. Sheets go to tmp/qa/.
// FRAMES_DIR: the approved frames (default: ../job-hunt/portfolio/presentation-frames).
import { existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import ffmpeg from 'ffmpeg-static';
import { createServer } from 'vite';
import sharp from 'sharp';
import { launch, root, serve } from './check-kit.mjs';
import { mixTrack } from './presentation-sounds.mjs';
import { frameArgs } from './video.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { upright: { type: 'boolean', default: false }, locale: { type: 'string', default: 'tr' }, out: { type: 'string' },
    from: { type: 'string', default: '0' }, to: { type: 'string', default: '60' }, fps: { type: 'string', default: '60' },
    scale: { type: 'string', default: '1' }, frames: { type: 'string' }, site: { type: 'string' }, size: { type: 'string', default: '2400x1350' },
  },
});
const [mode, list] = positionals;
const HOLDS = [3, 10, 20, 36.35, 45, 51, 58.5];
const qa = join(root, 'tmp/qa');
await mkdir(qa, { recursive: true });

const { base, close } = await serve();
const browser = await launch();
const viewport = values.upright ? { width: 540, height: 960 } : { width: 1280, height: 720 };
async function openScene(scale = 1) {
  const page = await browser.newPage({ viewport, colorScheme: 'dark', deviceScaleFactor: scale });
  page.on('console', (msg) => ['error', 'warning'].includes(msg.type()) && console.log(`[${msg.type()}]`, msg.text().slice(0, 400)));
  page.on('pageerror', (error) => console.log('[pageerror]', error.message));
  await page.goto(`${base}${values.locale === 'tr' ? '/tr' : ''}/presentation/?capture=1`);
  await page.waitForFunction(() => window.__renderAt, null, { timeout: 30_000 });
  return page;
}
const page = mode === 'video' || mode === 'poster' ? null : await openScene();
const shoot = async (t) => {
  await page.evaluate((at) => window.__renderAt(at), t);
  return page.screenshot();
};

async function sheet(rows, file) {
  const { width, height } = viewport;
  const columns = rows[0].length;
  const composite = rows.flatMap((row, y) => row.map((input, x) => ({ input, left: x * (width + 8), top: y * (height + 8) })));
  await sharp({ create: { width: columns * (width + 8), height: rows.length * (height + 8), channels: 3, background: '#444' } })
    .composite(composite.filter((c) => c.input))
    .png()
    .toFile(file);
  console.log(file);
}

if (mode === 'compare') {
  const dir = process.env.FRAMES_DIR ?? resolve(root, '../job-hunt/portfolio/presentation-frames');
  if (!existsSync(join(dir, 'sahne-1.jpg'))) throw new Error(`No approved frames in ${dir}. Set FRAMES_DIR.`);
  const wanted = list ? list.split(',').map(Number) : HOLDS.map((_, i) => i + 1);
  const rows = [];
  for (const n of wanted) rows.push([await sharp(join(dir, `sahne-${n}.jpg`)).resize(viewport.width, viewport.height).toBuffer(), await shoot(HOLDS[n - 1])]);
  await sheet(rows, values.out ?? join(qa, 'compare.png'));
} else if (mode === 'frames') {
  const shots = [];
  for (const t of list.split(',')) shots.push(await shoot(Number(t)));
  const columns = values.upright ? 4 : 2;
  const rows = [];
  while (shots.length) rows.push(Array.from({ length: columns }, () => shots.shift()));
  await sheet(rows, values.out ?? join(qa, 'frames.png'));
} else if (mode === 'pictures') {
  // The written page's pictures in both languages, and the link preview.
  const { capturePoly } = await import('./chronobeat-media.mjs');
  const poly = await capturePoly();
  const clean = '.ov-panel, .ov-progress { display: none !important }';
  for (const locale of ['en', 'tr']) {
    values.locale = locale;
    await sharp(poly[locale].full).webp({ quality: 92 }).toFile(join(root, `public/media/presentation/chronobeat-${locale}.webp`));
    const tab = await openScene();
    await tab.addStyleTag({ content: clean });
    for (const [name, t] of [['cover', 58.5], ['grocery', 20], ['trackmesh', 36.35]]) {
      await tab.evaluate((at) => window.__renderAt(at), t);
      await sharp(await tab.screenshot()).webp({ quality: 82 }).toFile(join(root, `public/media/presentation/${name}-${locale}.webp`));
    }
    if (locale === 'en') {
      await tab.setViewportSize({ width: 1200, height: 630 });
      await tab.waitForTimeout(300);
      await tab.evaluate(() => window.__renderAt(58.5));
      await sharp(await tab.screenshot()).png({ palette: true, quality: 90 }).toFile(join(root, 'public/og-presentation.png'));
    }
    await tab.close();
  }
} else if (mode === 'poster') {
  // A page of its own size; the canvas is drawn at twice that for sharp edges.
  const [width, height] = values.size.split('x').map(Number);
  const tab = await browser.newPage({ viewport: { width: width / 2, height: height / 2 }, deviceScaleFactor: 2, colorScheme: 'dark' });
  tab.on('pageerror', (error) => console.log('[pageerror]', error.message));
  await tab.goto(`${base}${values.locale === 'tr' ? '/tr' : ''}/presentation/?capture=1`);
  await tab.waitForFunction(() => window.__renderPoster, null, { timeout: 30_000 });
  await tab.evaluate((name) => window.__renderPoster(name), list);
  const file = values.out ?? join(qa, `poster-${list}.png`);
  await tab.screenshot({ path: file });
  console.log(file);
} else if (mode === 'video') {
  // Three pages work through the missing frames together, so a stopped run goes on where it was.
  const [from, to, fps] = [values.from, values.to, values.fps].map(Number);
  const own = values.frames ?? join(root, 'tmp/frames', `${values.locale}-${values.upright ? '9x16' : '16x9'}-${from}-${to}-${fps}`);
  if (!values.frames) await rm(own, { recursive: true, force: true });
  await mkdir(own, { recursive: true });
  const have = new Set(await readdir(own));
  const name = (i) => `${String(i).padStart(5, '0')}.jpg`;
  const missing = Array.from({ length: Math.round((to - from) * fps) }, (_, i) => i).filter((i) => !have.has(name(i)));
  await Promise.all(
    Array.from({ length: 3 }, async () => {
      const tab = await openScene(Number(values.scale));
      for (let i = missing.shift(); i !== undefined; i = missing.shift()) {
        await tab.evaluate((at) => window.__renderAt(at), from + i / fps);
        const shot = await tab.screenshot({ type: 'jpeg', quality: 93 });
        // Written under another name first: a half-written frame must not count as done.
        await writeFile(join(own, `${name(i)}.part`), shot);
        await rename(join(own, `${name(i)}.part`), join(own, name(i)));
      }
      await tab.close();
    }),
  );
  const pattern = join(own, '%05d.jpg');
  const width = viewport.width * Number(values.scale);
  const encode = (options) => execFileSync(ffmpeg, frameArgs({ pattern, fps, ...options }), { stdio: ['ignore', 'ignore', 'pipe'] });
  // The sound track covers the whole story, so only whole recordings get one.
  let audio;
  if (from === 0 && to === 60) {
    const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
    const { cues } = await vite.ssrLoadModule('/src/presentation/timeline.ts');
    const { sounds } = await vite.ssrLoadModule('/src/presentation/audio.ts');
    await vite.close();
    audio = `${own}.wav`;
    await mixTrack({ cues, sounds, duration: to, output: audio });
  }
  if (values.out) {
    encode({ audio, output: values.out, width });
    console.log(values.out);
  }
  if (values.site) {
    encode({ audio, output: values.site, width: values.upright ? 720 : 1280, rate: 30, bitrate: 690 });
    const sizes = join(root, 'src/data/presentationMedia.json');
    const media = JSON.parse(await readFile(sizes, 'utf8'));
    media[/presentation-(\w+-\w+)\.mp4$/.exec(values.site)[1]].bytes = statSync(values.site).size;
    await writeFile(sizes, `${JSON.stringify(media, null, 2)}\n`);
    console.log(values.site, statSync(values.site).size);
  }
} else {
  console.error('Pass compare, frames, video or poster.');
  process.exitCode = 1;
}
await browser.close();
close();
