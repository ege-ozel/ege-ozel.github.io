// Usage: npm run build && node scripts/presentation-check.mjs [part of a check name]
// Checks the built presentation page (/presentation/) in Chrome. Runs a few checks at a time.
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
