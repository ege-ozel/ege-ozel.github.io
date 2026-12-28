// Usage: npm run build && npm run check
// Serves dist/ locally and checks the built pages in Chrome through Playwright.
// PLAYWRIGHT_MODULE: path to a playwright package (default: "playwright").
// CHROME_PATH: Chrome executable (default: the installed Google Chrome on Windows).
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { launch, openPage, root, runAll, serve, typeIssues } from './check-kit.mjs';

const shots = join(root, 'tmp/qa');
const { base, close } = await serve();
await mkdir(shots, { recursive: true });
const browser = await launch();
const failures = [];
const fail = (where, message) => failures.push(`${where}: ${message}`);
const open = (path, viewport, options) => openPage(browser, base + path, viewport, options);
async function checkType(page, where) {
  for (const issue of await typeIssues(page)) fail(where, `type: ${issue}`);
}

/** Independent checks, each in its own browser context; runAll runs a few at a time. */
const tasks = [];
const task = (run) => tasks.push(run);

const viewports = { phone: { width: 375, height: 812 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1440, height: 900 } };
const pages = { en: '/', tr: '/tr/' };
const videoRequests = (page) =>
  page.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.name.endsWith('.mp4')).length);

for (const [locale, path] of Object.entries(pages)) {
  for (const [name, viewport] of Object.entries(viewports)) {
    task(async () => {
      const where = `${locale} ${name}`;
      const { context, page, errors } = await open(path, viewport);
      if ((await page.getAttribute('html', 'lang')) !== locale) fail(where, 'wrong html lang');
      if ((await page.textContent('h1'))?.trim() !== 'Ege Özel') fail(where, 'h1 is not "Ege Özel"');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 0) fail(where, `horizontal overflow ${overflow}px`);
      const screens = await page.evaluate(() =>
        [...document.querySelectorAll('.hero .shot')].filter((img) => img.complete && img.naturalWidth > 0).length,
      );
      if (screens !== 3) fail(where, `${screens} of 3 hero screens loaded`);
      const cvBottom = await page.evaluate(() => document.querySelector('.quick .btn--primary').getBoundingClientRect().bottom);
      if (cvBottom > viewport.height) fail(where, `CV button below the fold (${Math.round(cvBottom)}px)`);
      const smallTargets = await page.evaluate(() =>
        [...document.querySelectorAll('a.btn, .lang a, .quick__links a, .notes summary')]
          .filter((el) => el.getBoundingClientRect().height < 40)
          .map((el) => el.textContent.trim()),
      );
      if (smallTargets.length) fail(where, `touch targets under 40px: ${smallTargets.join(', ')}`);
      const unnamed = await page.evaluate(() =>
        [...document.querySelectorAll('.arr__link')].filter((lane) => {
          const name = lane.querySelector('.arr__name').getBoundingClientRect();
          const track = lane.querySelector('.arr__track').getBoundingClientRect();
          return name.width < 40 || (name.right > track.left + 1 && name.bottom > track.top + 1);
        }).length,
      );
      if (unnamed) fail(where, `${unnamed} timeline names are hidden behind their lane`);
      await checkType(page, where);
      await page.screenshot({ path: join(shots, `${locale}-${name}-fold.png`) });
      const hidden = [];
      for (const card of await page.locator('.card').all()) {
        await card.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
        // Waits for the card instead of a fixed time: on a busy computer one frame can take long.
        const shown = await page
          .waitForFunction((el) => Number(getComputedStyle(el).opacity) >= 0.99, await card.elementHandle(), { timeout: 2000 })
          .then(() => true, () => false);
        if (!shown) hidden.push(await card.locator('h3').textContent());
      }
      if (hidden.length) fail(where, `cards not revealed in view: ${hidden.join(', ')}`);
      await page.addStyleTag({ content: '.card { animation: none !important; }' });
      await page.screenshot({ path: join(shots, `${locale}-${name}.png`), fullPage: true });
      if (errors.length) fail(where, `console errors: ${errors.join(' | ')}`);
      await context.close();
    });
  }
}

// Desktop: skip link, JS weight, no video before intent, the sample, lightbox focus, hover, language switch
task(async () => {
  const where = 'en desktop';
  const { context, page, errors } = await open('/', viewports.desktop);
  await page.keyboard.press('Tab');
  if ((await page.evaluate(() => document.activeElement?.className)) !== 'skip') fail(where, 'first Tab is not the skip link');
  await page.keyboard.press('Enter');
  if ((await page.evaluate(() => document.activeElement?.id)) !== 'work') fail(where, 'skip link does not focus #work');
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));

  const js = await page.evaluate(() =>
    performance.getEntriesByType('resource').filter((r) => r.name.endsWith('.js')).reduce((sum, r) => sum + r.encodedBodySize, 0),
  );
  if (js > 320_000) fail(where, `${js} bytes of JS loaded`);
  if (await videoRequests(page)) fail(where, 'a video was requested before any interaction');
  // The featured hero opens the Grocery sample on the same page.
  const caseHref = await page.locator('.hero .btn--primary').getAttribute('href');
  if (caseHref !== '#grocery-demo') fail(where, `hero sample link is ${caseHref}`);

  if (await page.locator('#grocery-demo').isVisible()) fail(where, 'the sample shows before its button is pressed');
  await page.click('.hero .btn--primary');
  await page.waitForSelector('.sample', { timeout: 5000 }).catch(() => {});
  const items = () => page.locator('.sample__list li').count();
  const before = await items();
  await page.locator('.sample__stepper button:last-child').nth(1).click();
  if ((await items()) <= before) fail(where, 'adding a meal did not grow the shopping list');
  await page.locator('.sample__list input').first().check();
  await page.click('#grocery-demo > summary');
  await page.waitForTimeout(200);

  // A screen and the film open in the lightbox; Escape closes it and focus returns.
  for (const [name, target, content] of [
    ['screen', '.card .screen', '.lightbox__image'],
    ['film', '.card a[href$=".mp4"]', '.lightbox__video'],
  ]) {
    const opener = page.locator(target).first();
    await opener.scrollIntoViewIfNeeded();
    await opener.focus();
    await opener.press('Enter');
    await page.waitForTimeout(500);
    if (!(await page.locator(`dialog.lightbox[open] ${content}`).count())) fail(where, `the ${name} did not open in the lightbox`);
    if (name === 'film') {
      await page.waitForFunction(() => document.querySelector('.lightbox__video').currentTime > 0.3, null, { timeout: 5000 }).catch(() => fail(where, 'the film does not play'));
    }
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    if (await page.evaluate(() => document.querySelector('dialog.lightbox').open)) fail(where, `Escape did not close the ${name}`);
    if (!(await opener.evaluate((el) => el === document.activeElement))) fail(where, `focus did not return after the ${name}`);
  }

  const card = page.locator('.card').first();
  await card.scrollIntoViewIfNeeded();
  await card.hover();
  await page.waitForTimeout(700);
  const lift = await card.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42);
  if (Math.round(lift) !== 0) fail(where, `card moves on hover (${lift}px); hover should only firm the border`);

  await page.locator('.notes summary').first().click();
  if (!(await page.locator('.notes').first().evaluate((el) => el.open))) fail(where, 'technical notes did not open');

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.click('.lang a[hreflang="tr"]');
  // The switch swaps the language in place (no page load): wait for the new language.
  await page.waitForFunction(() => document.documentElement.lang === 'tr', null, { timeout: 5000 }).catch(() => {});
  if (new URL(page.url()).pathname !== '/tr/') fail(where, `language link went to ${page.url()}`);
  if ((await page.getAttribute('html', 'lang')) !== 'tr') fail(where, 'Turkish page lang is not tr');
  if (errors.length) fail(where, `console errors: ${errors.join(' | ')}`);
  await context.close();
});

// Touch phone: every project picture loads sharp enough for the screen
task(async () => {
  const where = 'en touch phone';
  const { context, page, errors } = await open('/', viewports.phone, { hasTouch: true, isMobile: true, deviceScaleFactor: 3 });
  const soft = await page.evaluate(async () => {
    const found = [];
    for (const img of document.querySelectorAll('.screen img, .hero .is-front .shot')) {
      img.scrollIntoView({ block: 'center', behavior: 'instant' });
      for (let i = 0; i < 100 && !(img.complete && img.naturalWidth); i++) await new Promise((r) => setTimeout(r, 30));
      // The file's own width over the drawn width; two pixels per point is sharp to the eye.
      const file = Number(img.currentSrc.match(/-(\d+)\.\w+$/)?.[1] ?? 0);
      if (file < img.getBoundingClientRect().width * 2) found.push(`${img.currentSrc.split('/').pop()} at ${Math.round(img.getBoundingClientRect().width)}px`);
    }
    return found;
  });
  if (soft.length) fail(where, `blurry pictures: ${soft.join(', ')}`);
  // Back to the top: away on the first screen, at the bottom right further down, and it works.
  const toTop = page.locator('.to-top a');
  const seen = () => toTop.evaluate((el) => { const box = el.getBoundingClientRect(); return box.top < innerHeight && box.bottom > 0 && box.right <= innerWidth; });
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  if (await seen()) fail(where, 'the back-to-top button shows on the first screen');
  for (const part of [0.4, 1]) {
    await page.evaluate((p) => window.scrollTo({ top: document.documentElement.scrollHeight * p, behavior: 'instant' }), part);
    if (!(await seen())) fail(where, `no back-to-top button at ${part * 100}% of the page`);
  }
  await page.screenshot({ path: join(shots, 'to-top.png') });
  await toTop.click();
  await page.waitForFunction(() => scrollY < 5, null, { timeout: 4000 }).catch(() => fail(where, 'the back-to-top button does not reach the top'));
  if (errors.length) fail(where, `console errors: ${errors.join(' | ')}`);
  await context.close();
});

// JavaScript off: the prerendered page is complete and shows no dead buttons
task(async () => {
  const { context, page } = await open('/', viewports.phone, { javaScriptEnabled: false });
  const ok = await page.evaluate(
    () =>
      document.querySelectorAll('.card').length === 3 &&
      document.querySelectorAll('.more__item').length === 6 &&
      document.querySelector('h1')?.textContent === 'Ege Özel',
  );
  if (!ok) fail('en no-JS', 'content missing without JavaScript');
  await context.close();
});

// Reduced motion: no lift, no animations, no autoplay
task(async () => {
  const where = 'en reduced motion';
  const { context, page } = await open('/', viewports.desktop, { reducedMotion: 'reduce' });
  await page.waitForTimeout(1200);
  if (await page.evaluate(() => [...document.querySelectorAll('video')].some((v) => !v.paused))) fail(where, 'a video autoplays');
  const card = page.locator('.card').first();
  await card.scrollIntoViewIfNeeded();
  await card.hover();
  await page.waitForTimeout(450);
  const lift = await card.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42);
  if (lift !== 0) fail(where, `card still lifts (${lift})`);
  if (await videoRequests(page)) fail(where, 'a video loaded without a click');
  const animated = await page.evaluate(
    () => [...document.querySelectorAll('.enter, .card')].filter((el) => getComputedStyle(el).animationName !== 'none').length,
  );
  if (animated) fail(where, `${animated} elements still animate`);
  await context.close();
});

// Case studies: static pages, both languages, every width
const casePages = [
  ['case', 'Grocery', 'grocery'],
  ['case-wsm', 'Workspace Agent Session Manager', 'wsm'],
].flatMap(([id, title, slug]) => [
  [id, title, 'en', `/projects/${slug}/`],
  [id, title, 'tr', `/tr/projects/${slug}/`],
]);
for (const [id, title, locale, path] of casePages) {
  for (const [name, viewport] of Object.entries(viewports)) {
    task(async () => {
      const where = `${id} ${locale} ${name}`;
      const { context, page, errors } = await open(path, viewport);
      if ((await page.getAttribute('html', 'lang')) !== locale) fail(where, 'wrong html lang');
      if ((await page.locator('h1').count()) !== 1) fail(where, 'not exactly one h1');
      if ((await page.textContent('h1'))?.trim() !== title) fail(where, `h1 is not "${title}"`);
      const headlineLines = await page.evaluate(() =>
        [...document.querySelectorAll('h1, h2')].map((h) => ({
          text: h.textContent.trim(),
          lines: Math.round(h.getBoundingClientRect().height / parseFloat(getComputedStyle(h).lineHeight)),
        })),
      );
      for (const h of headlineLines) if (h.lines > 2) fail(where, `"${h.text}" wraps to ${h.lines} lines`);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 0) fail(where, `horizontal overflow ${overflow}px`);
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      if (bg !== 'rgb(13, 15, 18)') fail(where, `page background is ${bg}`);
      const js = await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => r.name.endsWith('.js')).length);
      if (js > 1) fail(where, `${js} script files loaded on a static page`);
      const smallTargets = await page.evaluate(() =>
        [...document.querySelectorAll('.cs a.btn, .cs .lang a, .cs-toc a, .cs-top__home, .cs-footer a')]
          .filter((el) => el.getBoundingClientRect().height < 40)
          .map((el) => el.textContent.trim()),
      );
      if (smallTargets.length) fail(where, `touch targets under 40px: ${smallTargets.join(', ')}`);
      await checkType(page, where);
      await page.screenshot({ path: join(shots, `${id}-${locale}-${name}-fold.png`) });
      // Go to every lazy screen and wait for it, then check every one did load.
      await page.evaluate(async () => {
        for (const img of document.images) {
          img.scrollIntoView({ block: 'center', behavior: 'instant' });
          for (let i = 0; i < 100 && !img.complete; i++) await new Promise((r) => setTimeout(r, 30));
        }
      });
      const broken = await page.evaluate(() =>
        [...document.querySelectorAll('img')].filter((img) => !(img.complete && img.naturalWidth > 0)).map((img) => img.alt),
      );
      if (broken.length) fail(where, `images not loaded: ${broken.join(' | ')}`);
      await page.screenshot({ path: join(shots, `${id}-${locale}-${name}.png`), fullPage: true });
      if (errors.length) fail(where, `console errors: ${errors.join(' | ')}`);
      await context.close();
    });
  }
}

// Case study on desktop: skip link, table of contents, viewer, language and back links
task(async () => {
  const where = 'case en desktop';
  const { context, page, errors } = await open('/projects/grocery/', viewports.desktop);
  await page.keyboard.press('Tab');
  if ((await page.evaluate(() => document.activeElement?.className)) !== 'skip') fail(where, 'first Tab is not the skip link');
  await page.keyboard.press('Enter');
  if ((await page.evaluate(() => document.activeElement?.id)) !== 'case') fail(where, 'skip link does not focus #case');
  await page.click('.cs-toc a[href="#nutrition"]');
  // The page glides there (scroll-behavior: smooth); wait for it to arrive.
  await page.waitForFunction(() => Math.abs(document.getElementById('nutrition').getBoundingClientRect().top) < 40, null, { timeout: 3000 }).catch(() => {});
  const top = await page.evaluate(() => document.getElementById('nutrition').getBoundingClientRect().top);
  if (Math.abs(top) > 40) fail(where, `table of contents left #nutrition at ${Math.round(top)}px`);
  // A screen opens in the viewer and trades the page's picture for the sharp file.
  await page.locator('.cs-shots a.zoom').first().click();
  await page.waitForFunction(() => /-1170\.webp$/.test(document.querySelector('.viewer__image')?.src ?? ''), null, { timeout: 4000 }).catch(() => fail(where, 'the viewer does not show the sharp screen'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.click('.cs-top .lang a[hreflang="tr"]');
  // The switch swaps the language in place (no page load): wait for the new language.
  await page.waitForFunction(() => document.documentElement.lang === 'tr', null, { timeout: 5000 }).catch(() => {});
  if (new URL(page.url()).pathname !== '/tr/projects/grocery/') fail(where, `language link went to ${page.url()}`);
  await page.click('.cs-top__home');
  await page.waitForLoadState('networkidle');
  if (new URL(page.url()).pathname !== '/tr/') fail(where, `back link went to ${page.url()}`);
  if (errors.length) fail(where, `console errors: ${errors.join(' | ')}`);
  await context.close();
});

// WSM case study: the recording waits for a click, then plays; the language switch stays on the page
task(async () => {
  const where = 'case-wsm recording';
  const { context, page, errors } = await open('/projects/wsm/', viewports.desktop);
  const video = page.locator('.cs-video video');
  await video.scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  if (await video.evaluate((v) => v.currentSrc && v.readyState > 0)) fail(where, 'the recording loaded without a click');
  const played = await video.evaluate(async (v) => {
    await v.play();
    for (let i = 0; i < 60 && v.currentTime < 0.3; i++) await new Promise((r) => setTimeout(r, 50));
    return { at: v.currentTime, width: v.videoWidth, height: v.videoHeight, seconds: v.duration };
  });
  if (played.at < 0.3) fail(where, 'the recording does not play');
  if (played.width !== 1760 || played.height !== 1100 || Math.abs(played.seconds - 19) > 1) fail(where, `the recording is ${JSON.stringify(played)}`);
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  await page.click('.cs-top .lang a[hreflang="tr"]');
  await page.waitForFunction(() => document.documentElement.lang === 'tr', null, { timeout: 5000 }).catch(() => {});
  if (new URL(page.url()).pathname !== '/tr/projects/wsm/') fail(where, `language link went to ${page.url()}`);
  if (!(await page.textContent('#problem-title'))?.includes('Sorun')) fail(where, 'the page is not in Turkish after the switch');
  if (errors.length) fail(where, `console errors: ${errors.join(' | ')}`);
  await context.close();
});

// Case study without JavaScript is the same page
task(async () => {
  const { context, page } = await open('/projects/grocery/', viewports.phone, { javaScriptEnabled: false });
  const sections = await page.locator('.cs-section').count();
  if (sections !== 9) fail('case no-JS', `${sections} sections instead of 9`);
  await context.close();
});

// Theme: the system setting by default, a saved choice overrides it, both pages share it
for (const [where, path] of [['theme home', '/'], ['theme case', '/projects/grocery/']]) {
  for (const [name, viewport] of [['phone', viewports.phone], ['desktop', viewports.desktop]]) {
    task(async () => {
      const at = `${where} ${name}`;
      const { context, page, errors } = await open(path, viewport, { colorScheme: 'light' });
      const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      const pressed = () => page.evaluate(() => document.querySelector('[data-theme-choice][aria-pressed="true"]')?.dataset.themeChoice);
      if ((await bg()) !== 'rgb(246, 247, 249)') fail(at, `light system theme shows ${await bg()}`);
      if ((await pressed()) !== 'system') fail(at, `switch shows ${await pressed()} instead of system`);
      await page.screenshot({ path: join(shots, `light-${where.split(' ')[1]}-${name}-fold.png`) });
      await page.click('[data-theme-choice="dark"]');
      await page.waitForTimeout(1000);
      if ((await bg()) !== 'rgb(13, 15, 18)') fail(at, `dark choice shows ${await bg()}`);
      await page.reload({ waitUntil: 'networkidle' });
      if ((await bg()) !== 'rgb(13, 15, 18)' || (await pressed()) !== 'dark') fail(at, 'the dark choice is not kept after a reload');
      await page.click('[data-theme-choice="system"]');
      await page.waitForTimeout(1000);
      if ((await bg()) !== 'rgb(246, 247, 249)') fail(at, 'system choice does not return to light');
      if (errors.length) fail(at, `console errors: ${errors.join(' | ')}`);
      await context.close();
    });
  }
}

await runAll(tasks);
await browser.close();
close();
console.log(JSON.stringify({ screenshots: shots, failures }, null, 2));
if (failures.length) process.exit(1);
