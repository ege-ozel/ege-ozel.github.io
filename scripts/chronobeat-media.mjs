// Capture the local Chronobeat build in fresh, offline browser contexts.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import { launch, root } from './check-kit.mjs';

export async function capturePoly() {
  const dist = resolve(process.env.PROJECTS_DIR ?? join(root, '..'), 'metronome/dist');
  const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.woff2': 'font/woff2' };
  const server = createServer(async (req, res) => {
    const path = new URL(req.url, 'http://localhost').pathname;
    const file = join(dist, path === '/' ? 'index.html' : path);
    try {
      if (!file.startsWith(dist + '/') && !file.startsWith(dist + '\\')) throw new Error();
      const data = await readFile(file);
      res.setHeader('Content-Type', types[extname(file)] ?? 'application/octet-stream');
      res.end(data);
    } catch {
      res.writeHead(404).end();
    }
  });
  const browser = await launch();
  try {
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const url = 'http://127.0.0.1:' + server.address().port;
    const shots = {};
    for (const language of ['en', 'tr']) {
      const tab = await browser.newPage({
        viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2, serviceWorkers: 'block',
      });
      await tab.route('**/*', route => route.request().url().startsWith(url + '/') ? route.continue() : route.abort());
      await tab.addInitScript(lang => localStorage.setItem('metronome.settings.v1', JSON.stringify({ language: lang })), language);
      await tab.goto(url);
      await tab.locator('.seg-btn').nth(2).click();
      await tab.waitForSelector('#viz:visible');
      await tab.evaluate(() => document.fonts.ready);
      await tab.waitForTimeout(650);
      if (await tab.getAttribute('html', 'lang') !== language) throw new Error('Wrong Chronobeat language');
      const box = await tab.locator('#viz').boundingBox();
      shots[language] = {
        full: await tab.screenshot(),
        stage: await tab.screenshot({ clip: {
          x: 640 - box.height * 0.8, y: box.y, width: box.height * 1.6, height: box.height,
        } }),
      };
      await tab.close();
    }
    return shots;
  } finally {
    await browser.close();
    server.close();
  }
}
