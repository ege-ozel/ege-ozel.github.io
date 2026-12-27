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
const cardClipRequests = (page) =>
  page.evaluate(() =>
    performance.getEntriesByType('resource').filter((r) => r.name.endsWith('.mp4') && !r.name.includes('/hero-')).length,
  );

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
        [...document.querySelectorAll('a.btn, .lang a, .notes summary, .watch:not([hidden])')]
          .filter((el) => el.getBoundingClientRect().height < 40)
          .map((el) => el.textContent.trim()),
      );
      if (smallTargets.length) fail(where, `touch targets under 40px: ${smallTargets.join(', ')}`);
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

// Desktop: skip link, JS weight, no card clip before intent, hero loop, lightbox focus, hover, language switch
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
  if (await cardClipRequests(page)) fail(where, 'a card clip was requested before any interaction');
  // The featured hero opens the Grocery sample on the same page.
  const caseHref = await page.locator('.hero .btn--primary').getAttribute('href');
  if (caseHref !== '#grocery-demo') fail(where, `hero sample link is ${caseHref}`);

  // The Grocery card's clip opens in the lightbox; Escape closes it and focus returns.
  const watch = page.locator('.card .watch').first();
  await watch.scrollIntoViewIfNeeded();
  await watch.focus();
  await watch.press('Enter');
  await page.waitForTimeout(500);
  if (!(await page.evaluate(() => document.querySelector('dialog.lightbox').open))) fail(where, 'lightbox did not open');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  if (await page.evaluate(() => document.querySelector('dialog.lightbox').open)) fail(where, 'Escape did not close the lightbox');
  if (!(await page.evaluate(() => document.activeElement?.classList.contains('watch')))) {
    fail(where, 'focus did not return to the watch button');
  }

  const card = page.locator('.card').first();
  await card.scrollIntoViewIfNeeded();
  await card.hover();
  await page.waitForTimeout(700);
  const lift = await card.evaluate((el) => new DOMMatrix(getComputedStyle(el).transform).m42);
  if (Math.round(lift) !== 0) fail(where, `card moves on hover (${lift}px); hover should only firm the border and play the clip`);
  if (!(await card.evaluate((el) => !el.querySelector('.media__video')?.paused))) fail(where, 'hover did not start the card clip');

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

// Touch phone: a card clip plays when it scrolls into view, and only one at a time
task(async () => {
  const where = 'en touch phone';
  const { context, page, errors } = await open('/', viewports.phone, { hasTouch: true, isMobile: true });
  const cards = await page.locator('.card:has(.media__video)').all();
  for (const card of cards) {
    await card.locator('.media__video').evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' }));
    await page.waitForTimeout(1200);
    const playing = await page.evaluate(() => [...document.querySelectorAll('.media__video')].filter((v) => !v.paused).length);
    const own = await card.evaluate((el) => !el.querySelector('.media__video').paused);
    if (!own) fail(where, `${await card.locator('h3').textContent()} clip did not play in view`);
    if (playing !== 1) fail(where, `${playing} card clips playing at once`);
  }
  if (errors.length) fail(where, `console errors: ${errors.join(' | ')}`);
  await context.close();
});

// JavaScript off: the prerendered page is complete and shows no dead buttons
task(async () => {
  const { context, page } = await open('/', viewports.phone, { javaScriptEnabled: false });
  const ok = await page.evaluate(
    () =>
      document.querySelectorAll('.card').length === 4 &&
      document.querySelector('h1')?.textContent === 'Ege Özel' &&
      [...document.querySelectorAll('.watch')].every((b) => b.hidden),
  );
  if (!ok) fail('en no-JS', 'content missing or a watch button visible without JavaScript');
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
  if (await cardClipRequests(page)) fail(where, 'a card clip loaded without a click');
  const animated = await page.evaluate(
    () => [...document.querySelectorAll('.enter, .card')].filter((el) => getComputedStyle(el).animationName !== 'none').length,
  );
  if (animated) fail(where, `${animated} elements still animate`);
  await context.close();
});

// Grocery case study: static page, both languages, every width
const casePages = { en: '/projects/grocery/', tr: '/tr/projects/grocery/' };
for (const [locale, path] of Object.entries(casePages)) {
  for (const [name, viewport] of Object.entries(viewports)) {
    task(async () => {
      const where = `case ${locale} ${name}`;
      const { context, page, errors } = await open(path, viewport);
      if ((await page.getAttribute('html', 'lang')) !== locale) fail(where, 'wrong html lang');
      if ((await page.locator('h1').count()) !== 1) fail(where, 'not exactly one h1');
      if ((await page.textContent('h1'))?.trim() !== 'Grocery') fail(where, 'h1 is not the Grocery title');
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
      await page.screenshot({ path: join(shots, `case-${locale}-${name}-fold.png`) });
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
      if (await page.evaluate(() => performance.getEntriesByType('resource').some((r) => r.name.endsWith('.mp4')))) {
        fail(where, 'the recording loaded before play');
      }
      await page.screenshot({ path: join(shots, `case-${locale}-${name}.png`), fullPage: true });
      if (errors.length) fail(where, `console errors: ${errors.join(' | ')}`);
      await context.close();
    });
  }
}

// Case study on desktop: skip link, table of contents, recording, language and back links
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
  const video = page.locator('.cs-video video');
  await video.scrollIntoViewIfNeeded();
  await video.evaluate((el) => el.play());
  await page.waitForTimeout(1500);
  if ((await video.evaluate((el) => el.currentTime)) < 0.5) fail(where, 'the recording does not play');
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
