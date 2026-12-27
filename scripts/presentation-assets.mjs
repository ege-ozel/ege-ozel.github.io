// Usage: npm run presentation-assets
// Draws what is printed in the presentation's book and on its cards into
// public/media/presentation/tex/. Texts come from src/presentation/copy.ts and src/data/, the
// logos from each project's own repository next to this one (PROJECTS_DIR to change that).
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { launch, root } from './check-kit.mjs';
import { createServer } from 'vite';

// The texts and measures are TypeScript modules; Vite loads them as the site does.
const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { copy } = await vite.ssrLoadModule('/src/presentation/copy.ts');
const { CARDS, NAME_LINKS_PX, PAGE_PX, PHONE_PX } = await vite.ssrLoadModule('/src/presentation/layout.ts');
const { projects } = await vite.ssrLoadModule('/src/data/projects.ts');
const { profile } = await vite.ssrLoadModule('/src/data/profile.ts');
await vite.close();

const onlyChronobeat = process.argv.includes('--chronobeat');
const poly = await (await import('./chronobeat-media.mjs')).capturePoly();
const projectsDir = process.env.PROJECTS_DIR ?? resolve(root, '..');
const out = join(root, 'public/media/presentation/tex');
await mkdir(out, { recursive: true });

const b64 = async (path, type) => `data:${type};base64,${(await readFile(path)).toString('base64')}`;
const media = (name) => b64(join(root, 'public/media', `${name}.webp`), 'image/webp');
const font = (subset) => b64(join(root, `node_modules/@fontsource-variable/geist/files/geist-${subset}-wght-normal.woff2`), 'font/woff2');

const css = `@font-face{font-family:G;src:url(${await font('latin-ext')});font-weight:100 900;unicode-range:U+0100-02BA,U+1E00-1E9F}
@font-face{font-family:G;src:url(${await font('latin')});font-weight:100 900;unicode-range:U+0000-00FF,U+0131,U+2000-206F,U+20AC,U+2122,U+2192}
*{box-sizing:border-box;margin:0}body{font-family:G;color:#23211d;background:transparent;-webkit-font-smoothing:antialiased}
.page{width:${PAGE_PX.w}px;height:${PAGE_PX.h}px;padding:120px 130px 170px;position:relative;display:flex;flex-direction:column}
h1{font-weight:650;letter-spacing:-.035em;line-height:1.02}p{line-height:1.4}`;

// Each project's own icon. Woodcraft and the concept site have none, so they get none.
const iconFiles = {
  grocery: 'grocery/public/icons/icon-1024.png',
  trackmesh: 'track-mesh/docs/media/trackmesh-icon.png',
  metronome: 'metronome/src-tauri/icons/icon.png',
  wsm: 'workspace-agent-session-manager/images/icon.png',
  'interval-timer': 'interval-timer/docs/pwa/icons/icon-512.png',
  desktuk: 'desktuk/res/brand/logo.png',
  'pdf-reader': 'pdf-reader/src-tauri/icons/app-icon.png',
  'voice-type': 'voice-type/extension/icons/icon128.png',
};
const icons = {};
for (const [id, file] of Object.entries(iconFiles)) {
  if (onlyChronobeat && id !== 'metronome') continue;
  const path = join(projectsDir, file);
  if (!existsSync(path)) throw new Error(`Missing logo ${path}. Set PROJECTS_DIR to the folder that holds the project repositories.`);
  icons[id] = await b64(path, 'image/png');
}
icons['trackmesh-film'] = icons.trackmesh;
const logo = (id, size, style = '') => (icons[id] ? `<img src="${icons[id]}" style="width:${size}px;height:${size}px;flex:none;${style}">` : '');
const sentences = (text) => text.replaceAll('. ', '.<br>');

const page = (id, title, text, foot, color) => `<div class="page">${logo(id, 270, 'margin-bottom:44px')}<h1 style="font-size:172px">${title}</h1>
<div style="width:120px;height:12px;border-radius:6px;background:${color};margin:44px 0 52px"></div>
<p style="font-size:62px;letter-spacing:-.015em">${text}</p><p style="font-size:44px;color:#6b665c;margin-top:auto">${sentences(foot)}</p></div>`;

/** The pencil drawing of Grocery's list screen, on the outline the real screen will fill. */
function sketch() {
  const { x: X, y: Y, w: W, h: H, r: R } = PHONE_PX;
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const near = (v, a = 5) => (v + (random() - 0.5) * a).toFixed(1);
  const line = (x1, y1, x2, y2) =>
    [0, 1].map(() => `<path d="M${near(x1)} ${near(y1)} Q${near((x1 + x2) / 2, 9)} ${near((y1 + y2) / 2, 9)} ${near(x2)} ${near(y2)}"/>`).join('');
  const box = (x, y, w, h) =>
    line(x - 6, y, x + w + 8, y) + line(x + w, y - 6, x + w, y + h + 7) + line(x + w + 7, y + h, x - 8, y + h) + line(x, y + h + 6, x, y - 7);
  let inside = line(X + 40, Y + 96, X + 380, Y + 96) + line(X + 40, Y + 110, X + 300, Y + 108) + line(X + 560, Y + 100, X + 640, Y + 100);
  inside += box(X + 40, Y + 170, 120, 54) + line(X + 200, Y + 200, X + 300, Y + 200) + box(X + 40, Y + 268, W - 80, 72) + line(X + 70, Y + 304, X + 230, Y + 304);
  inside += line(X + 70, Y + 392, X + 270, Y + 392) + line(X + 70, Y + 446, X + 220, Y + 446);
  for (let i = 0; i < 9; i++) {
    const y = Y + 520 + i * 92;
    if (y > Y + H - 190) break;
    inside += box(X + 38, y, 34, 34) + line(X + 100, y + 18, X + 260 + random() * 170, y + 18) + line(X + 560, y + 18, X + 630, y + 18);
  }
  for (let i = 0; i < 5; i++) inside += box(X + 36 + i * 130, Y + H - 118, 62, 56) + line(X + 32 + i * 130, Y + H - 40, X + 102 + i * 130, Y + H - 40);
  return `<svg width="${PAGE_PX.w}" height="${PAGE_PX.h}" xmlns="http://www.w3.org/2000/svg"><defs>
<filter id="g" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="4" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="7" result="d"/><feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="8"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -3.2 2.35" result="n"/><feComposite in="d" in2="n" operator="in"/></filter></defs>
<g filter="url(#g)" fill="none" stroke="#2d2c2b" stroke-width="4.6" stroke-linecap="round"><rect x="${X}" y="${Y}" width="${W}" height="${H}" rx="${R}"/><rect x="${X - 5}" y="${Y + 4}" width="${W + 8}" height="${H - 6}" rx="${R + 4}" stroke-width="3"/>
${inside}${line(X, Y + H - 150, X + W, Y + H - 150)}${line(X - 90, Y, X - 26, Y)}${line(X - 90, Y + H, X - 26, Y + H)}${line(X - 58, Y + 8, X - 58, Y + H - 8)}</g></svg>`;
}

const names = (c) => [c.projects, 'CV', 'LinkedIn', 'GitHub', { en: 'Email', tr: 'E-posta' }[c === copy.tr ? 'tr' : 'en']];
const nameRight = (locale) => {
  const { x, top, w, row } = NAME_LINKS_PX;
  return `<div class="page"><p style="position:absolute;left:${x}px;width:${w}px;bottom:${PAGE_PX.h - top + 70}px;font-size:78px;font-weight:600;letter-spacing:-.025em;line-height:1.22">${profile.tagline[locale]}</p>
${names(copy[locale]).map((name, i) => `<div style="position:absolute;left:${x}px;top:${top + i * row}px;width:${w}px;height:${row}px;display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #23211d33;font-size:58px;font-weight:500"><span>${name}</span><span>→</span></div>`).join('')}</div>`;
};

async function card({ id }) {
  const project = projects.find((p) => p.id === id);
  if (!project) throw new Error(`Unknown project ${id}`);
  const tall = id === 'grocery';
  const [w, h] = tall ? [620, 1240] : [1000, 722];
  const picture = tall ? 'grocery-case/plan-390' : id === 'trackmesh-film' ? 'hero-1600' : project.poster && `${project.poster.base.replace('/media/', '')}-1600`;
  const src = id === 'metronome' ? `data:image/png;base64,${poly.en.stage.toString('base64')}` : picture && existsSync(join(root, 'public/media', `${picture}.webp`)) ? await media(picture) : null;
  // A project without a picture gets its name on its own colour, never a made-up screen.
  const inner = src
    ? `<div style="flex:1;border-radius:14px;background:url(${src}) top center/cover"></div>`
    : `<div style="flex:1;border-radius:14px;background:${project.accent};display:flex;flex-direction:column;justify-content:space-between;padding:44px"><div>${logo(id, 230)}</div><h1 style="font-size:120px;color:#101214">${project.title}</h1></div>`;
  const html = `<div style="width:${w}px;height:${h}px;background:#f3eee3;padding:28px 28px 0;display:flex;flex-direction:column">${inner}<div style="height:104px;display:flex;align-items:center;justify-content:space-between;font-size:42px;font-weight:600;letter-spacing:-.02em"><span style="display:flex;align-items:center;gap:20px">${src ? logo(id, 84) : ''}${project.title}</span><span style="width:26px;height:26px;border-radius:50%;background:${project.accent}"></span></div></div>`;
  return { id: `card-${id}`, w, h, html, width: tall ? 460 : 760, quality: 80 };
}

const full = { w: PAGE_PX.w, h: PAGE_PX.h, width: 1024, quality: 84 };
const chronobeat = (l) => ({
  ...full, id: `chronobeat-${l}`, width: PAGE_PX.w, quality: 92,
  html: `<div class="page" style="padding:110px 110px 150px">
    <div style="display:flex;align-items:center;gap:36px">${logo('metronome', 154)}<h1 style="font-size:138px">Chronobeat</h1></div>
    <img style="width:100%;margin:64px 0;border-radius:28px" src="data:image/png;base64,${poly[l].stage.toString('base64')}">
    <p style="font-size:62px;letter-spacing:-.015em">${copy[l].chronobeatText}</p>
    <p style="font-size:44px;color:#6b665c;margin-top:auto">${sentences(copy[l].chronobeatNote)}</p>
  </div>`,
});
const jobs = onlyChronobeat ? [chronobeat('en'), chronobeat('tr'), await card({ id: 'metronome' })] : [
  { ...full, id: 'sketch', html: sketch(), width: PAGE_PX.w, quality: 70 },
  { ...full, id: 'name-left', html: `<div class="page" style="justify-content:center;padding:120px 100px"><h1 style="font-size:372px">${profile.name.replace(' ', '<br>')}</h1></div>` },
  ...['en', 'tr'].flatMap((l) => [
    { ...full, id: `grocery-${l}`, html: page('grocery', 'Grocery', copy[l].groceryText, copy[l].groceryNote, '#7fae50') },
    {
      ...full,
      id: `trackmesh-${l}`,
      html: `<div class="page" style="justify-content:flex-end;padding:110px 90px"><div style="display:flex;align-items:center;gap:36px">${logo('trackmesh', 210)}<div><h1 style="font-size:140px">TrackMesh</h1><p style="font-size:46px;color:#6b665c;margin-top:16px">${copy[l].trackmeshNote}</p></div></div></div>`,
    },
    chronobeat(l),
    { ...full, id: `name-${l}`, html: nameRight(l) },
  ]),
  ...(await Promise.all(CARDS.map(card))),
];

for (const locale of ['en', 'tr']) {
  await sharp(poly[locale].full).webp({ quality: 92 }).toFile(join(out, '..', `chronobeat-${locale}.webp`));
}
const browser = await launch();
let total = 0;
await Promise.all(
  jobs.map(async ({ id, w, h, html, width, quality }) => {
    const tab = await browser.newPage({ viewport: { width: w, height: h } });
    await tab.setContent(`<style>${css}</style>${html}`);
    await tab.evaluate(() => document.fonts.ready);
    const shot = await tab.screenshot({ omitBackground: true });
    await tab.close();
    const webp = await sharp(shot).resize(width).webp({ quality, alphaQuality: 90 }).toBuffer();
    await writeFile(join(out, `${id}.webp`), webp);
    total += webp.length;
  }),
);
await browser.close();
console.log(`${jobs.length} pictures, ${(total / 1024).toFixed(0)} KB → ${out}`);
