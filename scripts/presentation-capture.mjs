// Usage: npm run build, then
//   npm run presentation-capture -- compare [scene numbers, e.g. 1,2]   next to the approved frames
//   npm run presentation-capture -- frames 14,15.5,17 [--upright]       any moments, as one sheet
// Draws moments of the built presentation through ?capture=1. Sheets go to tmp/qa/.
// FRAMES_DIR: the approved frames (default: ../job-hunt/portfolio/presentation-frames).
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import sharp from 'sharp';
import { launch, root, serve } from './check-kit.mjs';

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: { upright: { type: 'boolean', default: false }, locale: { type: 'string', default: 'tr' }, out: { type: 'string' } },
});
const [mode, list] = positionals;
const HOLDS = [3, 10, 20, 36.35, 45, 51, 58.5];
const qa = join(root, 'tmp/qa');
await mkdir(qa, { recursive: true });

const { base, close } = await serve();
const browser = await launch();
const viewport = values.upright ? { width: 540, height: 960 } : { width: 1280, height: 720 };
const page = await browser.newPage({ viewport, colorScheme: 'dark' });
page.on('console', (msg) => ['error', 'warning'].includes(msg.type()) && console.log(`[${msg.type()}]`, msg.text().slice(0, 400)));
page.on('pageerror', (error) => console.log('[pageerror]', error.message));
await page.goto(`${base}${values.locale === 'tr' ? '/tr' : ''}/presentation/?capture=1`);
await page.waitForFunction(() => window.__renderAt, null, { timeout: 30_000 });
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
} else {
  console.error('Pass compare or frames.');
  process.exitCode = 1;
}
await browser.close();
close();
