// Usage: node scripts/grocery-screens.mjs [out-dir]
// Takes sharp phone screens of the real Grocery app for the hero, the case study and the poster.
// The app runs from its own repository next to this one (PROJECTS_DIR to change that) with a
// stand-in server that answers with sample data, so no account and no real household is involved.
import { mkdir, readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { launch, root } from './check-kit.mjs';

const app = join(process.env.PROJECTS_DIR ?? resolve(root, '..'), 'grocery');
const out = resolve(process.argv[2] ?? join(root, 'tmp/grocery-screens'));
await mkdir(out, { recursive: true });

const nutrition = JSON.parse(await readFile(join(app, 'data/nutrition.json'), 'utf8')).map((row, id) => ({ id, ...row }));
const { createServer } = await import(pathToFileURL(join(app, 'node_modules/vite/dist/node/index.js')).href);
const vite = await createServer({ root: app, configFile: join(app, 'vite.config.ts'), logLevel: 'error', server: { port: 5199, host: '127.0.0.1' }, cacheDir: join(root, 'tmp/grocery-vite') });
await vite.listen();

const DAY = '2026-10-23';
const user = { email: 'sample@example.com', userId: 'sample' };
const meals = [
  ['kahvalti', 'yulaf ezmesi', 80], ['kahvalti', 'süt', 250], ['kahvalti', 'muz', 120], ['kahvalti', 'ceviz', 20],
  ['ogle', 'tavuk göğsü', 180], ['ogle', 'pirinç', 80], ['ogle', 'brokoli', 150], ['ogle', 'zeytinyağı', 10],
  ['ara', 'yoğurt', 200], ['ara', 'çilek', 150],
].map(([slot, food_id, quantity_g], position) => ({
  id: `m${position}`, household_id: 'home', date: DAY, slot, food_id, quantity_g, position, combo_id: null, batch_id: null, eaten_at: position < 8 ? `${DAY}T10:00:00Z` : null,
}));
const item = (name, qty, category, checked = false) => ({ id: name, name, qty, category, checked, addedAt: 1 });
const list = {
  id: 'l1', title: 'Haftalık alışveriş', createdAt: Date.parse(`${DAY}T08:00:00Z`),
  items: [
    item('Brokoli', '300 g', 'produce'), item('Muz', '6', 'produce'), item('Çilek', '500 g', 'produce', true),
    item('Süt', '1 L', 'dairy'), item('Yoğurt', '1 kg', 'dairy'),
    item('Tavuk göğsü', '600 g', 'meat'), item('Somon', '300 g', 'meat'),
    item('Pirinç', '1 kg', 'pantry'), item('Yulaf ezmesi', '500 g', 'pantry', true),
  ],
};
const plan = {
  name: 'Örnek', equation_sex: 'male', age_years: 30, height_cm: 178, weight_kg: 75, activity: 'moderate', goal: 'maintain',
  waist_cm: null, second_plan: null, active_plan: 1, food_exclusions: [], allergen_class_exclusions: [], out_of_scope: false,
};
function answer(url, method, body) {
  const path = url.pathname;
  if (path === '/api/auth-session') return user;
  if (path === '/api/households') return [{ id: 'home', name: 'Ev', created_at: `${DAY}T08:00:00Z`, owner_id: 'sample' }];
  if (path === '/api/state') return method === 'GET' ? { version: 3, state: { lists: [list], activeId: 'l1', groupByCategory: true } } : { version: 4 };
  if (path === '/api/meal-entries') return method === 'GET' ? meals.filter((m) => m.date >= (url.searchParams.get('from') ?? '') && m.date <= (url.searchParams.get('to') ?? '9')) : JSON.parse(body ?? '{}');
  if (path === '/api/nutrition') {
    if (method === 'POST') return nutrition.filter((row) => JSON.parse(body).names.some((n) => n === row.name_tr || row.aliases.includes(n)));
    const q = url.searchParams.get('q')?.toLocaleLowerCase('tr') ?? '';
    const from = Number(url.searchParams.get('offset') ?? 0);
    return nutrition.filter((row) => row.name_tr.includes(q)).slice(from, from + Number(url.searchParams.get('limit') ?? 60));
  }
  if (path === '/api/personal-plan') return plan;
  return [];
}

const browser = await launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'tr-TR', timezoneId: 'Europe/Istanbul', colorScheme: 'light', reducedMotion: 'reduce', serviceWorkers: 'block' });
await context.route('**/api/**', (route) => {
  const request = route.request();
  const url = new URL(request.url());
  if (!url.pathname.startsWith('/api/')) return route.continue();
  return route.fulfill({ json: answer(url, request.method(), request.postData()) });
});
const page = await context.newPage();
page.on('pageerror', (error) => console.error('page error:', error.message));
await page.clock.setFixedTime(new Date(`${DAY}T17:30:00+03:00`));
const settle = (ms = 700) => page.waitForTimeout(ms);
const shot = async (name) => { await page.screenshot({ path: join(out, `${name}.png`) }); console.log(name); };
const open = async (section) => {
  await page.goto(`http://127.0.0.1:5199/?section=${section}`, { waitUntil: 'load' });
  await settle(2200);
};
await open('besin');
await shot('nutrition');
await open('alisveris');
await shot('list');
await page.getByPlaceholder('Ürün ekle').click();
await page.getByPlaceholder('Ürün ekle').pressSequentially('mak', { delay: 40 });
await settle();
await shot('autocomplete');
await open('yemek');
await shot('plan');
await page.getByRole('button', { name: /Ürünler/ }).first().click();
await settle(1200);
const search = page.locator('input[type=search], input[placeholder*="ara" i]').last();
await search.click();
await search.pressSequentially('somon', { delay: 40 });
await settle(1200);
await page.getByRole('button', { name: /^somon\s+100g/ }).click();
await settle();
await shot('picker');
await page.getByRole('button', { name: /^Ekle/ }).last().click();
await settle(900);
await shot('undo');
await open('yemek');
await page.getByText('Akşam için', { exact: false }).first().click();
await settle(1000);
await page.getByText('Akşam için', { exact: false }).first().evaluate((el) => el.scrollIntoView({ block: 'start' }));
await page.mouse.wheel(0, -20);
await settle();
await shot('suggestions');
await browser.close();
await vite.close();
