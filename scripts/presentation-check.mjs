// Usage: npm run build && node scripts/presentation-check.mjs [part of a check name]
// Checks the built presentation page (/presentation/) in Chrome. Runs a few checks at a time.
import sharp from 'sharp';
import { gzipSync } from 'node:zlib';
import { mkdir, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { createServer } from 'vite';
import { launch, openPage, root, runAll, serve, typeIssues } from './check-kit.mjs';

const vite = await createServer({ root, server: { middlewareMode: true }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { projects } = await vite.ssrLoadModule('/src/data/projects.ts');
const { profile } = await vite.ssrLoadModule('/src/data/profile.ts');
await vite.close();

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
/** Whether the presentation goes away. Waits for it: with several scenes drawing at once a frame can take long. */
const closed = (page) =>
  page.waitForSelector('dialog.stage', { state: 'detached', timeout: 2000 }).then(
    () => true,
    () => false,
  );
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
  if (!(await closed(page))) fail('Escape does not close');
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

/** How many colour values of two pictures differ visibly. */
const differing = async (...shots) => {
  const [a, b] = await Promise.all(shots.map((shot) => sharp(shot).removeAlpha().raw().toBuffer()));
  let count = 0;
  for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 8) count += 1;
  return count;
};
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
  // Only the scene: a browser that has never drawn a kind of text or line pauses once for it, on any site.
  await page.addStyleTag({ content: '.ov { visibility: hidden }' });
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
  // Turned while open and opened that way: the same framing.
  const { page: other } = await open(paths.tr, { width: 844, height: 390 }, { hasTouch: true, isMobile: true });
  await start(other);
  await goTo(other, 'trackmesh');
  await goTo(page, 'trackmesh');
  await page.waitForTimeout(1600);
  const off = await differing(await page.locator('dialog.stage canvas').screenshot(), await other.locator('dialog.stage canvas').screenshot());
  if (off > 3000) fail(`the framing differs from a phone that was already turned (${off} values)`);
});

check('choosing a Grocery screen', async ({ open, fail }) => {
  const { page } = await open(paths.tr, viewports.desktop);
  await start(page);
  for (let i = 0; i < 2; i++) await page.keyboard.press('ArrowRight');
  const picture = () => page.locator('dialog.stage canvas').screenshot();
  await page.click('dialog.stage [data-front="0"]');
  await page.waitForTimeout(1600);
  const list = await picture();
  await page.click('dialog.stage [data-front="1"]');
  await page.waitForTimeout(1600);
  const plan = await picture();
  if ((await differing(list, plan)) < 20000) fail('the picture does not change');
  // Choosing it again draws on for a moment: nothing may still be on its way.
  await page.click('dialog.stage [data-front="1"]');
  await page.waitForTimeout(1600);
  const left = await differing(plan, await picture());
  if (left > 300) fail(`the screens stopped before their places, ${left} values still changed`);
  if ((await now(page)).mode !== 'exploring') fail('choosing a screen does not take over');
  if ((await page.getAttribute('dialog.stage [data-front="1"]', 'aria-pressed')) !== 'true') fail('the meal plan is not marked as chosen');
  if (!(await page.locator('dialog.stage [data-control="resume"]').isVisible())) fail('no way to continue');
});

/** Stops the clock and goes to the start of a scene. */
async function goTo(page, scene) {
  if ((await now(page)).mode === 'playing') await page.keyboard.press('Space');
  for (let i = 0; i < 7 && (await now(page)).scene !== scene; i++) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(80);
  }
}
const drag = (page, control, value) =>
  page.locator(`dialog.stage [data-control="${control}"]`).evaluate((input, v) => {
    input.value = String(v);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, value);
const shown = (page, text) =>
  page.evaluate((wanted) => {
    const visible = (el) => el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
    return [...document.querySelectorAll('dialog.stage .ov p, dialog.stage .ov-label, dialog.stage .ov output')].some((el) => el.textContent === wanted && visible(el));
  }, text);

check('TrackMesh follows its slider', async ({ open, fail }) => {
  const { page, errors } = await open(paths.tr, viewports.desktop);
  await start(page);
  await goTo(page, 'trackmesh');
  for (const [value, title, label] of [
    [0.3, '4 MiB’lık parçalar', 'Studio A'],
    [0.5, 'Değişen parça, 4 MiB', 'Studio B'],
    [0.775, 'Yalnız 4 MiB gider', 'Değişen parça, 4 MiB'],
    [1, 'Önce gör, sonra değiştir', 'Studio B'],
  ]) {
    await drag(page, 'share', value);
    await page.waitForTimeout(80);
    for (const text of [title, label, '96 MiB’lık örnek dosya', 'Erken önizleme 0.1.0']) {
      if (!(await shown(page, text))) fail(`at ${value} "${text}" is not visible`);
    }
  }
  const slider = page.locator('dialog.stage [data-control="share"]');
  await slider.focus();
  for (let i = 0; i < 90; i++) await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(80);
  if (Math.abs(Number(await slider.inputValue()) - 0.55) > 0.011) fail(`ninety arrow presses lead to ${await slider.inputValue()}, not 0.55`);
  if ((await slider.getAttribute('aria-valuetext')) !== 'Değişen parça, 4 MiB') fail(`the slider says "${await slider.getAttribute('aria-valuetext')}"`);
  if (errors.length) fail(`console errors: ${errors.join(' | ')}`);
});

for (const touch of [false, true]) {
  check(`TrackMesh drop with ${touch ? 'touch' : 'mouse'}`, async ({ open, fail }) => {
    const { page, context, errors } = await open(paths.en, touch ? viewports.phone : viewports.desktop, { hasTouch: touch, isMobile: touch });
    await start(page);
    await goTo(page, 'trackmesh');
    await drag(page, 'share', 0.6);
    const part = page.locator('.ov-part');
    const session = touch ? await context.newCDPSession(page) : null;
    const center = async (node) => {
      const { x, y, width, height } = await node.boundingBox();
      if (width < 40 || height < 40) fail('target below 40px');
      return { x: x + width / 2, y: y + height / 2 };
    };
    for (const success of [false, true]) {
      await part.waitFor();
      const startAt = await center(part);
      if (session) await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [startAt] });
      else {
        await page.mouse.move(startAt.x, startAt.y);
        await page.mouse.down();
      }
      const target = await center(page.locator('.ov-target'));
      const end = success ? target : { x: 10, y: 10 };
      if (session) {
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [end] });
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      } else {
        await page.mouse.move(end.x, end.y, { steps: 5 });
        await page.mouse.up();
      }
      const value = await page.locator('[data-control="share"]').inputValue();
      if (Number(value) !== (success ? 1 : 0.6)) fail(`drop ended at ${value}`);
      if ((await now(page)).mode !== 'exploring') fail('the clock kept running');
    }
    if (errors.length) fail(errors.join(' | '));
  });
}

check('Chronobeat mode controls and Continue', async ({ open, fail }) => {
  const { page, errors } = await open(paths.tr, viewports.phone, { hasTouch: true, isMobile: true });
  await start(page);
  await goTo(page, 'chronobeat');
  const tabs = page.locator('.ov-modes button');
  if ((await tabs.allTextContents()).join() !== 'Daire,Çizgi,Poli,Davul') fail('wrong mode names');
  for (const mode of ['line', 'poly', 'drums', 'circle']) {
    const tab = page.locator(`button[data-display="${mode}"]`);
    await tab.tap();
    if (await tab.getAttribute('aria-pressed') !== 'true') fail(`${mode} is not selected`);
    if (mode === 'poly') {
      await page.locator('[data-rhythm="A"]').selectOption('5');
      await page.locator('[data-rhythm="B"]').selectOption('7');
    }
    if ((await now(page)).mode !== 'exploring') fail('the clock kept running');
  }
  await tabs.last().press('Enter');
  await page.locator('[data-control="resume"]').tap();
  if ((await now(page)).mode !== 'playing' || await page.locator('.ov-modes').isVisible()) fail('Continue did not restore the story');
  if (errors.length) fail(errors.join(' | '));
});

check('changing the tempo', async ({ open, fail }) => {
  const { page } = await open(paths.en, viewports.desktop);
  await start(page);
  await goTo(page, 'chronobeat');
  await drag(page, 'tempo', 90);
  await page.waitForTimeout(100);
  if (!(await shown(page, '90 BPM'))) fail('the panel does not say 90 BPM');
  // The dialog counts the beats it draws; time a few of them.
  const beats = await page.evaluate(async () => {
    const stage = document.querySelector('dialog.stage');
    const at = [];
    await new Promise((done) => {
      const seen = new MutationObserver(() => {
        at.push(performance.now());
        if (at.length === 5) {
          seen.disconnect();
          done();
        }
      });
      seen.observe(stage, { attributes: true, attributeFilter: ['data-beat'] });
      setTimeout(done, 6000);
    });
    return at;
  });
  const gap = (beats.at(-1) - beats[0]) / (beats.length - 1);
  if (!(Math.abs(gap - 667) < 25)) fail(`beats come every ${gap.toFixed(0)} ms, not 667`);
});

check('clicking the book opens the last scene', async ({ open, fail }) => {
  const { page } = await open(paths.tr, viewports.desktop);
  await start(page);
  await goTo(page, 'click');
  await page.mouse.click(800, 480);
  await page.waitForTimeout(300);
  const { t, scene, mode } = await now(page);
  if (scene !== 'finale' || t < 53 || t > 54 || mode !== 'playing') fail(`the click led to ${scene} at ${t}, ${mode}`);
});

for (const [name, viewport] of [['desktop', viewports.desktop], ['phone', viewports.phone]]) {
  check(`links on the last scene, ${name}`, async ({ open, fail }) => {
    const { page } = await open(paths.tr, viewport);
    await start(page);
    await goTo(page, 'finale');
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(200);
    const links = await page.evaluate(() =>
      [...document.querySelectorAll('dialog.stage .ov-link')].filter((a) => a.checkVisibility()).map((a) => {
        const { left, top, right, bottom } = a.getBoundingClientRect();
        return { id: a.dataset.id, href: a.getAttribute('href'), inside: left > -2 && top > -2 && right < innerWidth + 2 && bottom < innerHeight + 2, small: right - left < 24 || bottom - top < 24 };
      }),
    );
    const wanted = {
      ...Object.fromEntries(projects.map((p) => [p.id, p.links[0].href])),
      projects: '/tr/#work',
      cv: profile.publicCv.tr,
      linkedin: profile.linkedin,
      github: profile.github,
      email: `mailto:${profile.email}`,
    };
    if (projects.length !== 11) fail(`${projects.length} projects in the data, the wall has 11`);
    for (const [id, href] of Object.entries(wanted)) {
      const link = links.find((l) => l.id === id);
      if (link?.href !== href) fail(`${id} leads to ${link?.href}, not ${href}`);
      else if (!link.inside) fail(`${id} lies outside the window`);
      else if (link.small) fail(`${id} is under 24px`);
    }
    if (links.length !== Object.keys(wanted).length) fail(`${links.length} links`);
    const reached = new Set();
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press('Tab');
      reached.add(await page.evaluate(() => document.activeElement?.dataset?.id));
    }
    for (const id of Object.keys(wanted)) if (!reached.has(id)) fail(`Tab does not reach ${id}`);
  });
}

check('sound is off until it is asked for', async ({ open, fail }) => {
  const { page, errors } = await open(paths.en, viewports.desktop);
  await page.evaluate(() => {
    window.__contexts = [];
    const Real = window.AudioContext;
    window.AudioContext = class extends Real {
      constructor(...args) {
        super(...args);
        window.__contexts.push(this);
      }
    };
  });
  const files = () => page.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.name.endsWith('.wav')).length);
  await start(page);
  await page.waitForTimeout(300);
  if (await page.evaluate(() => window.__contexts.length)) fail('an audio context exists before the button is pressed');
  if (await files()) fail('sounds were fetched before the button was pressed');
  const button = page.locator('dialog.stage [data-control="sound"]');
  if ((await button.getAttribute('aria-pressed')) !== 'false') fail('the button does not say that sound is off');
  await button.click();
  await page.waitForTimeout(700);
  if ((await button.getAttribute('aria-pressed')) !== 'true') fail('the button does not say that sound is on');
  if ((await files()) !== 7) fail(`${await files()} sounds fetched, not 7`);
  const state = () => page.evaluate(() => window.__contexts[0]?.state);
  if ((await state()) !== 'running') fail(`the sound is ${await state()}`);
  const hide = (hidden) =>
    page.evaluate((value) => {
      Object.defineProperty(document, 'hidden', { value, configurable: true });
      document.dispatchEvent(new Event('visibilitychange'));
    }, hidden);
  await hide(true);
  await page.waitForTimeout(200);
  if ((await state()) !== 'suspended') fail('sound goes on in a hidden tab');
  await hide(false);
  await page.waitForTimeout(200);
  if ((await state()) !== 'running') fail('sound does not come back with the tab');
  await button.click();
  await page.waitForTimeout(200);
  if ((await state()) !== 'suspended') fail('the button does not turn the sound off');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  if ((await state()) !== 'closed') fail('the sound stays open after closing');
  if (errors.length) fail(`console errors: ${errors.join(' | ')}`);
});

const video = (page) =>
  page.evaluate(() => {
    const v = document.querySelector('dialog.stage video');
    return v ? { src: new URL(v.currentSrc || v.src).pathname, t: v.currentTime, paused: v.paused } : null;
  });

check('without WebGL2 the video plays', async ({ open, fail }) => {
  const { page } = await open(paths.tr, viewports.phone);
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return type === 'webgl2' ? null : real.call(this, type, ...rest);
    };
  });
  await page.reload();
  await page.click('[data-present="start"]');
  await page.waitForSelector('dialog.stage video');
  await page.waitForFunction(() => document.querySelector('dialog.stage video').currentTime > 0.2);
  const { src } = await video(page);
  if (!src.endsWith('/presentation-tr-9x16.mp4')) fail(`an upright Turkish phone got ${src}`);
  if ((await stageRequests(page)).length) fail('the scene was fetched although it cannot run');
  await page.keyboard.press('Escape');
  if (!(await closed(page))) fail('Escape does not close the video');
});

check('the video goes on where the scene stopped', async ({ open, fail }) => {
  const { page } = await open(paths.en, viewports.desktop);
  await start(page);
  await goTo(page, 'trackmesh');
  await drag(page, 'share', 0.32);
  await page.waitForTimeout(100);
  const { t } = await now(page);
  await page.evaluate(() => document.querySelector('dialog.stage canvas').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
  await page.waitForSelector('dialog.stage video');
  await page.waitForFunction(() => document.querySelector('dialog.stage video').currentTime > 1);
  const at = await video(page);
  if (at.t < t - 0.5 || at.t > t + 1.5) fail(`the scene stopped at ${t}, the video plays at ${at.t}`);
  if (await page.locator('dialog.stage canvas').count()) fail('the dead scene is still there');
});

check('a scene that cannot be fetched becomes the video', async ({ open, fail }) => {
  const { page } = await open(paths.en, viewports.desktop);
  await page.route(/\/live[^/]*\.js/, (route) => route.abort());
  await page.click('[data-present="start"]');
  await page.waitForSelector('dialog.stage video');
  if (!(await video(page)).src.endsWith('/presentation-en-16x9.mp4')) fail(`got ${(await video(page)).src}`);
});

check('the video link opens the video here', async ({ open, fail }) => {
  const { page } = await open(paths.en, viewports.desktop);
  await page.click('[data-present="video"]');
  await page.waitForSelector('dialog.stage video');
  await page.click('dialog.stage [data-control="close"]');
  if (!(await closed(page))) fail('the button does not close the video');
  if ((await page.evaluate(() => document.activeElement?.dataset?.present)) !== 'video') fail('focus did not return to the video link');
});

check('reduced motion shows stills', async ({ open, fail }) => {
  const { page } = await open(paths.en, viewports.desktop, { reducedMotion: 'reduce' });
  await start(page);
  const seen = [];
  for (let i = 0; i < 7; i++) {
    const before = await now(page);
    await page.waitForTimeout(250);
    if ((await now(page)).t !== before.t) fail(`time runs by itself at ${before.t}`);
    seen.push(before.t);
    await page.click('dialog.stage [data-control="next"]');
    await page.waitForTimeout(80);
  }
  if (seen.join() !== '3,10,20,36.3,45,51,58.5' && seen.join() !== '3,10,20,36.4,45,51,58.5') fail(`the stills are at ${seen.join()}`);
});

check('data saver offers only the video, with its size', async ({ open, fail }) => {
  const { page } = await open(paths.tr, viewports.phone);
  await page.addInitScript(() => Object.defineProperty(navigator, 'connection', { value: { saveData: true }, configurable: true }));
  await page.reload();
  await page.waitForTimeout(200);
  if (await page.locator('[data-present="start"]').isVisible()) fail('start is visible');
  const text = await page.textContent('[data-present="video"]');
  if (!/\d,\d MB/.test(text)) fail(`the video button says "${text}"`);
});

for (const [locale, path] of Object.entries(paths)) {
  check(`what start downloads stays under 1.5 MB, ${locale}`, async ({ open, fail }) => {
    const { page } = await open(path, viewports.desktop);
    const sizes = new Map();
    page.on('response', async (response) => {
      const url = new URL(response.url());
      if (!url.pathname.includes('.') || sizes.has(url.pathname)) return;
      sizes.set(url.pathname, 0);
      const body = await response.body().catch(() => Buffer.alloc(0));
      // GitHub Pages compresses scripts and styles; pictures and sounds travel as they are.
      sizes.set(url.pathname, /\.(js|css)$/.test(url.pathname) ? gzipSync(body).length : body.length);
    });
    await start(page);
    await page.click('dialog.stage [data-control="sound"]');
    await page.waitForTimeout(1000);
    const total = [...sizes.values()].reduce((a, b) => a + b, 0);
    if (total > 1_500_000) fail(`${total} bytes`);
    if (total < 500_000) fail(`only ${total} bytes seen, the measurement is broken`);
  });
}

check('taking over early waits for the thing to stand', async ({ open, fail }) => {
  const { page } = await open(paths.en, viewports.desktop);
  await start(page);
  // Playing, right after the scene changes: the phones and the dial are not up yet.
  for (const [scene, take, from] of [['grocery', () => page.click('dialog.stage [data-front="1"]'), 17.3], ['chronobeat', () => drag(page, 'tempo', 90), 41]]) {
    for (let i = 0; i < 7 && (await now(page)).scene !== scene; i++) {
      await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(80);
    }
    await take();
    await page.waitForTimeout(100);
    const at = await now(page);
    if (at.mode !== 'exploring' || at.t < from) fail(`${scene} was taken over at ${at.t}, before ${from}`);
    await page.click('dialog.stage [data-control="resume"]');
  }
});

check('keys work after the used control goes away', async ({ open, fail }) => {
  const { page } = await open(paths.en, viewports.desktop);
  await start(page);
  await goTo(page, 'grocery');
  await page.click('dialog.stage [data-front="1"]');
  for (const wanted of ['trackmesh', 'chronobeat', 'click', 'finale']) {
    await page.keyboard.press('ArrowRight');
    await page.waitForTimeout(100);
    if ((await now(page)).scene !== wanted) return fail(`right arrow stopped before ${wanted}`);
  }
  await page.focus('dialog.stage .ov-link');
  for (const wanted of ['click', 'chronobeat']) {
    await page.keyboard.press('ArrowLeft');
    await page.waitForTimeout(100);
    if ((await now(page)).scene !== wanted) return fail(`left arrow stopped before ${wanted}`);
  }
});

check('losing the graphics card while loading opens only the video', async ({ open, fail }) => {
  const { page } = await open(paths.en, viewports.desktop);
  await page.evaluate(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      const gl = real.call(this, type, ...rest);
      if (type === 'webgl2' && this.classList.contains('stage__canvas') && !window.__lost) {
        window.__lost = true;
        setTimeout(() => gl.getExtension('WEBGL_lose_context').loseContext());
      }
      return gl;
    };
  });
  await page.click('[data-present="start"]');
  await page.waitForSelector('dialog.stage video');
  await page.waitForTimeout(3000);
  if (!(await page.evaluate(() => window.__lost))) fail('the context was never lost, the check is broken');
  if (await page.locator('dialog.stage canvas, dialog.stage .ov').count()) fail('the scene opened over the video');
});

check('reduced motion without WebGL2 does not start the video', async ({ open, fail }) => {
  const { page } = await open(paths.en, viewports.desktop, { reducedMotion: 'reduce' });
  await page.evaluate(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
      return type === 'webgl2' ? null : real.call(this, type, ...rest);
    };
  });
  await page.click('[data-present="start"]');
  await page.waitForSelector('dialog.stage video');
  await page.waitForTimeout(700);
  if (!(await video(page)).paused) fail('the video plays by itself');
  await page.keyboard.press('Escape');
  if (!(await closed(page))) fail('Escape does not close the video');
  // Asking for the video is asking for motion.
  await page.click('[data-present="video"]');
  await page.waitForFunction(() => document.querySelector('dialog.stage video')?.currentTime > 0.2, null, { timeout: 5000 });
});

check('a slow computer gets less detail without freezing, then the offer of the video', async ({ open, fail }) => {
  const { page } = await open(paths.en, viewports.desktop);
  await page.evaluate(() => {
    const real = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (draw) => setTimeout(() => real(draw), 35);
    window.cancelAnimationFrame = (id) => clearTimeout(id);
  });
  await start(page);
  await page.evaluate(() => {
    window.__freezes = [];
    new PerformanceObserver((list) => list.getEntries().forEach((e) => window.__freezes.push(Math.round(e.duration)))).observe({ type: 'longtask' });
  });
  await page.waitForSelector('dialog.stage .ov-slow:not([hidden])', { timeout: 20000 });
  const worst = await page.evaluate(() => Math.max(0, ...window.__freezes));
  if (worst > 700) fail(`the picture froze for ${worst} ms`);
  const { t } = await now(page);
  await page.click('dialog.stage [data-control="to-video"]');
  await page.waitForFunction(() => document.querySelector('dialog.stage video')?.currentTime > 1);
  const at = await video(page);
  if (at.t < t - 0.5 || at.t > t + 2) fail(`the scene was at ${t}, the video plays at ${at.t}`);
});

check('the slow notice leaves Continue free and can be dismissed', async ({ open, fail }) => {
  const { page } = await open(paths.tr, viewports.phone);
  await page.evaluate(() => {
    const real = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (draw) => setTimeout(() => real(draw), 35);
    window.cancelAnimationFrame = (id) => clearTimeout(id);
  });
  await start(page);
  await page.waitForSelector('dialog.stage .ov-slow:not([hidden])', { timeout: 20000 });
  await goTo(page, 'grocery');
  await page.click('dialog.stage [data-front="1"]');
  const box = (selector) => page.locator(`dialog.stage ${selector}`).boundingBox();
  const [notice, pill] = [await box('.ov-slow'), await box('.ov-pill')];
  if (notice.y < pill.y + pill.height && pill.y < notice.y + notice.height && notice.x < pill.x + pill.width && pill.x < notice.x + notice.width) fail('the notice covers Continue');
  const dismiss = page.locator('dialog.stage [data-control="dismiss"]');
  if (!(await dismiss.count())) return fail('the notice cannot be dismissed');
  if ((await dismiss.boundingBox()).height < 40) fail('the dismiss button is under 40px');
  await dismiss.click();
  if (await page.locator('dialog.stage .ov-slow').isVisible()) fail('the notice stays');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(200);
  if ((await now(page)).scene !== 'trackmesh') fail('the keys stop working after dismissing');
});

check('the video button names the file it opens', async ({ open, fail }) => {
  for (const [viewport, shape] of [[viewports.phone, '9x16'], [viewports.desktop, '16x9']]) {
    const { page } = await open(paths.tr, viewport);
    const link = page.locator('[data-present="video"]');
    const href = await link.getAttribute('href');
    if (!href.endsWith(`-${shape}.mp4`)) fail(`${shape}: the link goes to ${href}`);
    const { size } = await stat(join(root, 'public', `media/presentation/presentation-tr-${shape}.mp4`));
    const wanted = `${(size / 1e6).toFixed(1).replace('.', ',')} MB`;
    if (!(await link.textContent()).includes(wanted)) fail(`${shape}: not ${wanted}`);
  }
});

check('a video that cannot load says so', async ({ open, fail }) => {
  const { page } = await open(paths.tr, viewports.phone);
  await page.route('**/*.mp4', (route) => route.abort());
  await page.click('[data-present="video"]');
  const alert = page.locator('dialog.stage [role="alert"]');
  await alert.waitFor({ timeout: 5000 }).catch(() => {});
  if (!(await alert.count())) return fail('nothing is said');
  if (await page.locator('dialog.stage video').count()) fail('the empty player is still there');
  await alert.locator('button').click();
  if (!(await closed(page))) fail('the dialog stays open');
  await page.waitForTimeout(300);
  if (!(await page.evaluate(() => Math.abs(document.querySelector('#presentation-written').getBoundingClientRect().top) < 200))) fail('the written page is not in view');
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
