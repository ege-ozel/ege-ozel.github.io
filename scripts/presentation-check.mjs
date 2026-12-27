// Usage: npm run build && node scripts/presentation-check.mjs [part of a check name]
// Checks the built presentation page (/presentation/) in Chrome. Runs a few checks at a time.
import sharp from 'sharp';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { launch, openPage, root, runAll, serve, typeIssues } from './check-kit.mjs';

const shots = join(root, 'tmp/qa');
const viewports = { phone: { width: 375, height: 812 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1440, height: 900 } };
const paths = { en: '/presentation/', tr: '/tr/presentation/' };

const checks = [];
const check = (name, run) => checks.push({ name, run });

for (const [locale, path] of Object.entries(paths)) {
  for (const [name, viewport] of Object.entries(viewports)) {
    check(`page ${locale} ${name}`, async ({ open, fail }) => {
      const { page, errors } = await open(path, viewport);
      if ((await page.getAttribute('html', 'lang')) !== locale) fail('wrong html lang');
      if ((await page.locator('h1').count()) !== 1) fail('not exactly one h1');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 0) fail(`horizontal overflow ${overflow}px`);
      const small = await page.evaluate(() =>
        [...document.querySelectorAll('.pres .btn, .pres .lang a, .cs-top__home, .cs-footer a')]
          .filter((el) => el.checkVisibility() && el.getBoundingClientRect().height < 40)
          .map((el) => el.textContent.trim()),
      );
      if (small.length) fail(`touch targets under 40px: ${small.join(', ')}`);
      for (const issue of await typeIssues(page)) fail(`type: ${issue}`);
      await page.evaluate(async () => {
        for (const img of document.images) {
          img.loading = 'eager';
          await img.decode().catch(() => {});
        }
      });
      const broken = await page.evaluate(() => [...document.images].filter((img) => !img.naturalWidth).map((img) => img.src));
      if (broken.length) fail(`images not loaded: ${broken.join(', ')}`);
      await page.screenshot({ path: join(shots, `presentation-${locale}-${name}.png`), fullPage: true });
      if (errors.length) fail(`console errors: ${errors.join(' | ')}`);
    });
  }
}

check('page without JavaScript', async ({ open, fail }) => {
  const { page } = await open(paths.tr, viewports.phone, { javaScriptEnabled: false });
  if ((await page.locator('.pres-product:visible').count()) !== 3) fail('the three products are not all visible');
  if (await page.locator('[data-present="start"]').isVisible()) fail('a start button that cannot work is visible');
  if (!(await page.locator('[data-present="video"]').isVisible())) fail('the video link is missing');
});

/** What the running presentation says about itself: scene, mode and time in tenths of a second. */
const now = (page) =>
  page.evaluate(() => {
    const d = document.querySelector('dialog.stage');
    return d ? { scene: d.dataset.scene, mode: d.dataset.mode, t: Number(d.dataset.t) } : null;
  });
const ready = (page) => page.waitForSelector('dialog.stage[data-scene]', { timeout: 20000 });
async function start(page) {
  await page.click('[data-present="start"]');
  await ready(page);
}
const stageRequests = (page) =>
  page.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /\/(stage|live|three)[^/]*\.js/.test(n)));

check('loads the scene only after start', async ({ open, fail }) => {
  const { page, errors } = await open(paths.en, viewports.desktop);
  if (!(await page.locator('[data-present="start"]').isVisible())) fail('the start button is not visible');
  if ((await stageRequests(page)).length) fail('the scene was fetched before start');
  await start(page);
  if (!(await stageRequests(page)).length) fail('the scene was not fetched after start');
  const before = (await now(page)).t;
  await page.waitForTimeout(1500);
  const after = await now(page);
  if (!(after.t > before)) fail(`time does not move: ${before} → ${after.t}`);
  if (after.mode !== 'playing') fail(`mode is ${after.mode}`);
  if (errors.length) fail(`console errors: ${errors.join(' | ')}`);
});

check('starts once on a double click', async ({ open, fail }) => {
  const { page } = await open(paths.en, viewports.desktop);
  await page.evaluate(() => {
    const button = document.querySelector('[data-present="start"]');
    button.click();
    button.click();
  });
  await ready(page);
  await page.waitForTimeout(500);
  const count = await page.locator('dialog.stage canvas').count();
  if (count !== 1) fail(`${count} canvases`);
});

check('stays closed when closed while loading', async ({ open, fail }) => {
  const { page, errors } = await open(paths.en, viewports.desktop);
  await page.route(/\/(stage|live|three)[^/]*\.js/, async (route) => {
    await new Promise((r) => setTimeout(r, 1000));
    await route.continue();
  });
  await page.click('[data-present="start"]');
  await page.waitForSelector('dialog.stage[open]');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(3000);
  if (await page.locator('dialog.stage, canvas').count()) fail('the scene opened after it was closed');
  if ((await page.evaluate(() => document.activeElement?.dataset?.present)) !== 'start') fail('focus is not on start');
  if (errors.length) fail(`console errors: ${errors.join(' | ')}`);
});

check('starts after the language switch', async ({ open, fail }) => {
  const { page } = await open(paths.en, viewports.desktop);
  await page.click('.lang a[hreflang="tr"]');
  await page.waitForFunction(() => document.documentElement.lang === 'tr');
  if (!(await page.locator('[data-present="start"]').isVisible())) fail('the start button disappeared');
  await start(page);
  if (!(await page.locator('dialog.stage button[aria-label="Duraklat"]').count())) fail('the controls are not in Turkish');
});

check('keyboard', async ({ open, fail }) => {
  const { page } = await open(paths.en, viewports.desktop);
  await start(page);
  await page.keyboard.press('Space');
  if ((await now(page)).mode !== 'paused') fail('space does not pause');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(100);
  if ((await now(page)).scene !== 'sketch') fail(`right arrow went to ${(await now(page)).scene}`);
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(100);
  if ((await now(page)).scene !== 'closer') fail('left arrow does not go back');
  await page.keyboard.press('Space');
  await page.waitForTimeout(100);
  if ((await now(page)).mode !== 'playing') fail('space does not continue');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  if (await page.locator('dialog.stage').count()) fail('Escape does not close');
  if ((await page.evaluate(() => document.activeElement?.dataset?.present)) !== 'start') fail('focus did not return to start');
});

check('taking over and continuing', async ({ open, fail }) => {
  const { page } = await open(paths.en, viewports.desktop);
  await start(page);
  await page.keyboard.press('ArrowRight');
  const slider = page.locator('dialog.stage input[data-control="drawing"]');
  await slider.fill('0.5');
  await page.waitForTimeout(100);
  const stopped = await now(page);
  if (stopped.mode !== 'exploring') fail(`mode is ${stopped.mode} after moving the slider`);
  await page.waitForTimeout(400);
  if ((await now(page)).t !== stopped.t) fail('time moves while exploring');
  await page.click('dialog.stage [data-control="resume"]');
  await page.waitForTimeout(400);
  const going = await now(page);
  if (going.mode !== 'playing' || going.t < stopped.t) fail(`continued at ${JSON.stringify(going)}, stopped at ${stopped.t}`);
});

check('phone swipe', async ({ open, fail }) => {
  const { page } = await open(paths.tr, viewports.phone, { hasTouch: true, isMobile: true });
  await start(page);
  const swipe = (from, to) =>
    page.evaluate(
      ([a, b]) => {
        const canvas = document.querySelector('dialog.stage canvas');
        const send = (type, x) => canvas.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: 'touch', pointerId: 7, clientX: x, clientY: 400 }));
        send('pointerdown', a);
        send('pointermove', b);
        send('pointerup', b);
      },
      [from, to],
    );
  await swipe(300, 80);
  await page.waitForTimeout(150);
  if ((await now(page)).scene !== 'sketch') fail(`swipe left went to ${(await now(page)).scene}`);
  await swipe(80, 300);
  await page.waitForTimeout(150);
  if ((await now(page)).scene !== 'closer') fail('swipe right does not go back');
  for (const issue of await typeIssues(page)) fail(`type: ${issue}`);
});

const moment = async (page, t) => {
  await page.evaluate((at) => window.__renderAt(at), t);
  return page.screenshot();
};
check('the same moment is always the same picture', async ({ open, fail }) => {
  const { page, errors } = await open(`${paths.tr}?capture=1`, { width: 960, height: 540 });
  await page.waitForFunction(() => window.__renderAt);
  for (const [t, other] of [[20, 45], [36.35, 3], [58.5, 24.8]]) {
    const first = await moment(page, t);
    await moment(page, other);
    const [a, b] = await Promise.all([first, await moment(page, t)].map((shot) => sharp(shot).removeAlpha().raw().toBuffer()));
    // Graphics cards may round a few pixels differently; anything visible fails.
    let different = 0;
    let most = 0;
    a.forEach((v, i) => {
      if (v === b[i]) return;
      different += 1;
      most = Math.max(most, Math.abs(v - b[i]));
    });
    if (different > 100 || most > 2) fail(`second ${t} looks different the second time (${different} values, up to ${most})`);
  }
  if (errors.length) fail(`console errors: ${errors.join(' | ')}`);
});

check('no pause when a scene appears for the first time', async ({ open, fail }) => {
  const { page } = await open(paths.tr, viewports.desktop);
  await start(page);
  await page.waitForTimeout(300);
  await page.evaluate(() => {
    window.__long = [];
    let last = performance.now();
    const step = () => {
      const at = performance.now();
      if (at - last > 150) window.__long.push(`${document.querySelector('dialog.stage')?.dataset.t} s: ${Math.round(at - last)} ms`);
      last = at;
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(250);
  }
  const long = await page.evaluate(() => window.__long);
  if (long.length) fail(`the picture stopped at ${long.join(', ')}`);
});

check('turning the phone', async ({ open, fail }) => {
  const { page } = await open(paths.tr, { width: 390, height: 844 }, { hasTouch: true, isMobile: true });
  await start(page);
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Space');
  const before = await now(page);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.waitForTimeout(400);
  const after = await now(page);
  if (after.t !== before.t || after.scene !== before.scene) fail(`${JSON.stringify(before)} became ${JSON.stringify(after)}`);
  const box = await page.locator('dialog.stage canvas').boundingBox();
  if (box.width !== 844 || box.height !== 390) fail(`the scene is ${box.width} × ${box.height}`);
});

check('choosing a Grocery screen', async ({ open, fail }) => {
  const { page } = await open(paths.tr, viewports.desktop);
  await start(page);
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowRight');
  await page.click('dialog.stage [data-front="1"]');
  await page.waitForTimeout(100);
  if ((await now(page)).mode !== 'exploring') fail('choosing a screen does not take over');
  if ((await page.getAttribute('dialog.stage [data-front="1"]', 'aria-pressed')) !== 'true') fail('the meal plan is not marked as chosen');
  if (!(await page.locator('dialog.stage [data-control="resume"]').isVisible())) fail('no way to continue');
});

const { base, close } = await serve();
await mkdir(shots, { recursive: true });
const browser = await launch();
const failures = [];
const wanted = checks.filter((c) => c.name.includes(process.argv[2] ?? ''));

await runAll(
  wanted.map(({ name, run }) => async () => {
    const contexts = [];
    const fail = (message) => failures.push(`${name}: ${message}`);
    const open = async (path, viewport, options) => {
      const opened = await openPage(browser, base + path, viewport, options);
      contexts.push(opened.context);
      return opened;
    };
    try {
      await run({ open, fail, base });
    } catch (error) {
      fail(String(error).split('\n').slice(0, 3).join(' '));
    }
    for (const context of contexts) await context.close();
  }),
);

await browser.close();
close();
console.log(JSON.stringify({ checks: wanted.length, failures }, null, 2));
if (failures.length || !wanted.length) process.exit(1);
