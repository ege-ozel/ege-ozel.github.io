// Shared by browser-check.mjs and presentation-check.mjs: the local server, the browser and the
// typography rules.
import { createReadStream, existsSync, readFileSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(fileURLToPath(import.meta.url), '../..');
const dist = join(root, 'dist');
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE ?? 'playwright');

const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.mp4': 'video/mp4',
  '.pdf': 'application/pdf',
  '.wav': 'audio/wav',
};

/** Serves dist/ on a free local port. */
export async function serve() {
  const server = createServer((req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = join(dist, path);
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (!file.startsWith(dist) || !existsSync(file)) {
      res.writeHead(404).end('not found');
      return;
    }
    const type = types[extname(file)] ?? 'application/octet-stream';
    // Part of a file, as GitHub Pages also answers; a video cannot jump without it.
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '');
    if (range) {
      const { size } = statSync(file);
      const start = Number(range[1]);
      const end = Math.min(size - 1, range[2] ? Number(range[2]) : size - 1);
      if (start > end) {
        res.writeHead(416, { 'content-range': `bytes */${size}` }).end();
        return;
      }
      res.writeHead(206, { 'content-type': type, 'accept-ranges': 'bytes', 'content-range': `bytes ${start}-${end}/${size}`, 'content-length': end - start + 1 });
      createReadStream(file, { start, end }).pipe(res);
      return;
    }
    res.writeHead(200, { 'content-type': type, 'accept-ranges': 'bytes' });
    createReadStream(file).pipe(res);
  });
  await new Promise((done) => server.listen(0, '127.0.0.1', done));
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, close: () => server.close() };
}

/** Launches Chrome; extra arguments are for the 3D scene. */
export function launch(args = []) {
  return chromium.launch({
    executablePath: process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    args,
  });
}

export async function openPage(browser, url, viewport, options = {}) {
  // The site follows the system theme; the main checks run dark, the theme block below runs light.
  const context = await browser.newContext({ viewport, colorScheme: 'dark', ...options });
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  const errors = [];
  page.on('console', (msg) => msg.type() === 'error' && errors.push(msg.text()));
  page.on('pageerror', (err) => errors.push(err.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  return { context, page, errors };
}

// Typography: every rendered size, weight and family comes from a token in tokens.css,
// prose stays readable, and no text spills out of its box.
const tokenNames = (prefix) => [...readFileSync(join(root, 'src/styles/tokens.css'), 'utf8').matchAll(new RegExp(`(--${prefix}-[\\w-]+):`, 'g'))].map((m) => m[1]);
const typeTokens = { sizes: [...new Set(tokenNames('fs'))], weights: [...new Set(tokenNames('fw'))] };
// Selectors allowed outside the type tokens (none today).
const typeExceptions = [];
// Notes and captions may stay at the small size; every other running paragraph is 16px or more.
const noteRoles = ['.cs-note', '.cs-small', '.arr__note'];

/** Returns a list of typography problems on the page. */
export async function typeIssues(page) {
  return page.evaluate(
    ({ sizes, weights, exceptions, notes }) => {
      const out = [];
      const probe = document.createElement('span');
      probe.style.cssText = 'position:absolute;visibility:hidden;display:inline-block;';
      document.body.append(probe);
      const resolve = (prop, name) => {
        probe.style[prop] = `var(${name})`;
        return getComputedStyle(probe)[prop];
      };
      const allowedSizes = sizes.map((n) => parseFloat(resolve('fontSize', n)));
      const allowedWeights = weights.map((n) => resolve('fontWeight', n));
      const families = ['--font', '--mono'].map((n) => resolve('fontFamily', n));
      const label = (el) => `${el.tagName.toLowerCase()}${el.className ? '.' + String(el.className).trim().split(/\s+/).join('.') : ''} "${el.textContent.trim().slice(0, 30)}"`;

      const textEls = [...document.body.querySelectorAll('*')].filter(
        (el) =>
          !el.closest('svg, script, style, noscript, [hidden], [aria-hidden="true"]') &&
          !exceptions.some((s) => el.matches(s)) &&
          !el.closest('.sr-only') &&
          el.checkVisibility({ visibilityProperty: true }) &&
          [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()),
      );
      for (const el of textEls) {
        const cs = getComputedStyle(el);
        const size = parseFloat(cs.fontSize);
        if (!allowedSizes.some((s) => Math.abs(s - size) < 0.5)) out.push(`size ${size}px is not a token: ${label(el)}`);
        if (!allowedWeights.includes(cs.fontWeight)) out.push(`weight ${cs.fontWeight} is not a token: ${label(el)}`);
        if (!families.includes(cs.fontFamily)) out.push(`font family outside the tokens: ${label(el)}`);
        const tracking = parseFloat(cs.letterSpacing) / size;
        if (tracking < -0.0405) out.push(`tracking ${tracking.toFixed(3)}em is tighter than -0.04em: ${label(el)}`);
        const block = !cs.display.startsWith('inline') && cs.display !== 'contents';
        const onlyText = [...el.children].every((c) => getComputedStyle(c).display.startsWith('inline'));
        if (block && onlyText && cs.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 1) {
          out.push(`text overflows its box by ${el.scrollWidth - el.clientWidth}px: ${label(el)}`);
        }
      }

      // Prose: running paragraphs of two or more lines
      for (const p of document.querySelectorAll('p')) {
        if (!p.checkVisibility() || p.textContent.trim().length < 120) continue;
        const cs = getComputedStyle(p);
        const lines = p.getBoundingClientRect().height / parseFloat(cs.lineHeight);
        if (lines < 2) continue;
        // Characters on a full line: the box width over the average width of this paragraph's own characters.
        const text = p.textContent.trim();
        probe.style.font = cs.font;
        probe.style.letterSpacing = cs.letterSpacing;
        probe.style.whiteSpace = 'nowrap';
        probe.textContent = text;
        const measure = Math.round(p.clientWidth / (probe.getBoundingClientRect().width / text.length));
        probe.textContent = '';
        if (measure > 75) out.push(`about ${measure} characters per line, over 75: ${label(p)}`);
        if (parseFloat(cs.fontSize) < 15.5 && !notes.some((s) => p.matches(s))) out.push(`running text at ${cs.fontSize}: ${label(p)}`);
      }
      for (const h of document.querySelectorAll('h1, h2, h3')) {
        const wrap = getComputedStyle(h).textWrapStyle ?? getComputedStyle(h).textWrap;
        if (h.checkVisibility() && !String(wrap).includes('balance')) out.push(`heading without text-wrap: balance: ${label(h)}`);
      }
      probe.remove();
      return [...new Set(out)];
    },
    { ...typeTokens, exceptions: typeExceptions, notes: noteRoles },
  );
}

/** Runs independent async jobs, a few at a time. */
export async function runAll(jobs, limit = 3) {
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: limit }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) await job();
    }),
  );
}
