import { describe, expect, it } from 'vitest';
import { featuredProjects, moreProjects } from '../src/data/projects';
import { renderPage } from '../src/entry-server';

const en = renderPage('en');
const tr = renderPage('tr');

const anchors = (html: string) => [...html.matchAll(/<a\b[^>]*>/g)].map((m) => m[0]);

describe('prerendered page', () => {
  it('leads with the name, role and availability', () => {
    expect(en.html).toMatch(/<h1 class="quick__name">Ege Özel<\/h1>/);
    expect(en.html).toContain('Software Developer · React &amp; TypeScript');
    expect(en.html).toContain('Open to work');
    expect(tr.html).toContain('İş fırsatlarına açık');
    expect(en.title).toBe('Ege Özel, Software Developer');
  });

  it('never publishes a phone number or broken values, and links only the public CVs as PDFs', () => {
    for (const html of [en.html, tr.html]) {
      for (const banned of ['5544321601', '554 432', '+90', 'tel:', 'undefined', '[object Object]']) {
        expect(html, banned).not.toContain(banned);
      }
      const pdfs = [...html.matchAll(/href="([^"]+\.pdf)"/g)].map((m) => m[1]);
      expect(pdfs.length).toBeGreaterThan(0);
      expect(pdfs.every((p) => /^\/cv\/ege-ozel-cv-(en|tr)\.pdf$/.test(p))).toBe(true);
    }
  });

  it('offers the CV in the page language', () => {
    expect(en.html).toContain('href="/cv/ege-ozel-cv-en.pdf"');
    expect(tr.html).toContain('href="/cv/ege-ozel-cv-tr.pdf"');
    expect(en.html).not.toContain('subject=CV');
  });

  it('shows three stats in the header', () => {
    expect(en.html.match(/class="stat"/g)?.length).toBe(3);
  });

  it('opens external links safely in a new tab', () => {
    const external = anchors(en.html).filter((a) => /href="https?:/.test(a));
    expect(external.length).toBeGreaterThanOrEqual(12);
    for (const a of external) {
      expect(a).toContain('target="_blank"');
      expect(a).toContain('rel="noopener noreferrer"');
    }
  });

  it('links the employers and the thesis project', () => {
    expect(en.html).toContain('href="https://patikaglobal.com"');
    expect(en.html).toContain('href="https://www.traderlands.com"');
    expect(en.html).toContain('href="https://github.com/ege-ozel/gencomparator-frontend"');
    expect(tr.html).toContain('Bitirme projesi: Gencomparator');
  });

  it('links to the verified profiles', () => {
    expect(en.html).toContain('href="https://github.com/ege-ozel"');
    expect(en.html).toContain('href="https://www.linkedin.com/in/ege-%C3%B6zel-a721231bb"');
  });

  it('prerenders the three Grocery screens first and eagerly, one with high priority, and every project picture lazily', () => {
    // The portrait is a small header image; the rest are screens and posters.
    const images = [...en.html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]).filter((img) => !img.includes('portrait'));
    expect(images.length).toBe(3 + [...featuredProjects, ...moreProjects].reduce((n, p) => n + (p.poster ? 1 : 0) + (p.shots?.length ?? 0), 0));
    for (const img of images.slice(0, 3)) {
      expect(img).toContain('/media/grocery-case/');
      expect(img).toContain('loading="eager"');
    }
    expect(images.filter((img) => /fetchPriority="high"|fetchpriority="high"/i.test(img))).toHaveLength(1);
    for (const img of images.slice(3)) expect(img).toContain('loading="lazy"');
  });

  it('opens with Grocery and links its case study in the page language', () => {
    expect(en.html.indexOf('id="hero-title"')).toBeLessThan(en.html.indexOf('<section id="work"'));
    expect(en.html).toMatch(/id="hero-title"[^>]*>Grocery<\/h2>/);
    expect(en.html).toContain('href="/projects/grocery/"');
    expect(tr.html).toContain('href="/tr/projects/grocery/"');
    expect(en.html).not.toContain('TrackMesh: DAW projects');
    expect(en.html.match(/<article id="[^"]+" class="card"/g)?.length).toBe(featuredProjects.length);
    expect(en.html.indexOf('id="wsm-title"')).toBeLessThan(en.html.indexOf('id="trackmesh-title"'));
  });

  it('includes every project in the page navigation', () => {
    const navigation = en.html.match(/<nav class="wayfinder__menu"[\s\S]*?<\/nav>/)?.[0] ?? '';
    for (const project of [...featuredProjects, ...moreProjects]) {
      expect(navigation).toContain(`href="#${project.id}"`);
      expect(en.html).toContain(`id="${project.id}"`);
    }
  });

  it('offers a clearly labelled sample demo in both languages', () => {
    expect(en.html).toContain('id="grocery-demo"');
    expect(en.html).toContain('does not run the app');
    expect(tr.html).toContain('uygulamanın öneri motorunu çalıştırmaz');
    // Closed until its button opens it, so the page starts calm.
    expect(en.html).not.toMatch(/<details[^>]*id="grocery-demo"[^>]*\sopen/);
    expect(en.html).toContain('href="#grocery-demo"');
  });

  it('marks the current language and links to the other', () => {
    expect(en.html).toMatch(/<a href="\/" hrefLang="en" lang="en" aria-current="page">EN<\/a>/);
    expect(en.html).toMatch(/<a href="\/tr\/" hrefLang="tr" lang="tr">TR<\/a>/);
    expect(tr.html).toMatch(/<a href="\/tr\/" hrefLang="tr" lang="tr" aria-current="page">TR<\/a>/);
  });

  it('keeps choices few: at most three buttons per project and one main button each', () => {
    const lists = [...en.html.matchAll(/<ul class="links"[\s\S]*?<\/ul>/g)].map((m) => m[0]);
    expect(lists).toHaveLength(featuredProjects.length + moreProjects.length);
    for (const list of lists) {
      const buttons = list.match(/class="btn/g)?.length ?? 0;
      expect(buttons).toBeGreaterThan(0);
      expect(buttons).toBeLessThanOrEqual(3);
      expect(list.match(/btn--primary/g)?.length ?? 0).toBeLessThanOrEqual(1);
    }
  });

  it('hydrates the page, plays no video by itself and renders the lightbox closed', () => {
    expect(en.html).toContain('data-hydrate');
    expect(en.html).not.toMatch(/<video\b/);
    expect(en.html.match(/\.mp4/g)).toHaveLength(1);
    expect(en.html).toContain('href="/media/trackmesh-film.mp4"');
    expect(en.html).toMatch(/<dialog\b[^>]*class="lightbox"/);
    expect(en.html).not.toMatch(/<dialog\b[^>]*\sopen[\s=>]/);
  });

  it('leads to the presentation in the same language, after the CV', () => {
    for (const [page, href, text] of [[en, '/presentation/', 'Watch the presentation'], [tr, '/tr/presentation/', 'Sunumu izle']] as const) {
      expect(page.html).toMatch(new RegExp(`<a[^>]+href="${href}"[^>]*>${text}`));
      expect(page.html.indexOf(`href="${href}"`)).toBeGreaterThan(page.html.indexOf('/cv/ege-ozel-cv'));
    }
  });

  it('has a skip link to the projects', () => {
    expect(en.html.indexOf('class="skip" href="#work"')).toBeLessThan(en.html.indexOf('<header id="top" class="quick"'));
    expect(en.html.indexOf('<header id="top" class="quick"')).toBeGreaterThan(-1);
    expect(en.html).toContain('<section id="work"');
  });
});

describe('Grocery case study', () => {
  const caseEn = renderPage('en', 'grocery');
  const caseTr = renderPage('tr', 'grocery');

  it('has its own title, description and one h1', () => {
    expect(caseEn.title).toBe('Grocery — From Meal Planning to Shared Shopping · Ege Özel');
    expect(caseTr.title).toBe('Grocery — Yemek planından ortak alışverişe · Ege Özel');
    expect(caseEn.description.length).toBeGreaterThan(80);
    expect(caseEn.description.length).toBeLessThan(260);
    for (const html of [caseEn.html, caseTr.html]) expect(html.match(/<h1\b/g)).toHaveLength(1);
  });

  it('has the nine sections in order, each with a heading', () => {
    const ids = ['problem', 'walkthrough', 'architecture', 'nutrition', 'tradeoffs', 'status', 'credits', 'contact'];
    const positions = ids.map((id) => caseEn.html.indexOf(`<section id="${id}"`));
    expect(positions.every((p) => p > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    for (const id of ids) expect(caseEn.html).toContain(`id="${id}-title"`);
  });

  it('links the public source, the live app, the portfolio and the other language', () => {
    expect(caseEn.html).toContain('href="https://github.com/ozan-ozel/grocery"');
    expect(caseEn.html).toContain('href="https://grocery-five-ecru.vercel.app"');
    expect(caseEn.html).toContain('href="/"');
    expect(caseEn.html).toMatch(/<a href="\/tr\/projects\/grocery\/" hrefLang="tr" lang="tr">TR<\/a>/);
    expect(caseTr.html).toMatch(/<a href="\/tr\/projects\/grocery\/" hrefLang="tr" lang="tr" aria-current="page">TR<\/a>/);
    expect(caseTr.html).toContain('href="/tr/"');
  });

  it('says the live app needs a sign-in and does not offer a demo that does not exist', () => {
    expect(caseEn.html).toContain('needs a Google sign-in');
    expect(caseTr.html).toContain('Google ile giriş yapmak gerekiyor');
    expect(caseEn.html).not.toMatch(/Explore demo|Live demo/);
  });

  it('never calls the suggestions AI or the nutrition logic clinically validated', () => {
    const text = caseEn.html.replace(/<[^>]+>/g, ' ');
    expect(text).toContain('no language model');
    expect(text).toContain('Not clinically validated');
    expect(text).not.toMatch(/AI-powered|AI recommendation|clinically proven|medical-grade/i);
  });

  it('credits the co-developer in both languages', () => {
    expect(caseEn.html).toContain('Ozan Özel started it');
    expect(caseTr.html).toContain('Ozan Özel projeyi');
  });

  it('loads the first screen eagerly and the rest lazily', () => {
    const images = [...caseEn.html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
    expect(images[0]).toContain('loading="eager"');
    for (const img of images.slice(1)) expect(img).toContain('loading="lazy"');
    for (const img of images) expect(img).toMatch(/alt="[^"]{20,}"/);
  });

  it('needs no JavaScript: nothing on the page asks to be hydrated', () => {
    expect(caseEn.html).not.toContain('data-hydrate');
  });

  it('opens external links safely and reuses the portfolio contact details', () => {
    for (const a of anchors(caseEn.html).filter((tag) => /href="https?:/.test(tag))) {
      expect(a).toContain('target="_blank"');
      expect(a).toContain('rel="noopener noreferrer"');
    }
    expect(caseEn.html).toContain('href="mailto:egeozeldev@gmail.com"');
    expect(caseEn.html).toContain('href="/cv/ege-ozel-cv-en.pdf"');
    expect(caseTr.html).toContain('href="/cv/ege-ozel-cv-tr.pdf"');
  });
});

describe('Workspace Agent Session Manager case study', () => {
  const caseEn = renderPage('en', 'wsm');
  const caseTr = renderPage('tr', 'wsm');

  it('has its own title, description and one h1', () => {
    expect(caseEn.title).toContain('Workspace Agent Session Manager');
    expect(caseTr.title).toContain('Vaka çalışması');
    for (const page of [caseEn, caseTr]) {
      expect(page.description.length).toBeGreaterThan(80);
      expect(page.description.length).toBeLessThan(260);
      expect(page.html.match(/<h1\b/g)).toHaveLength(1);
    }
  });

  it('tells the problem before the solution, each section with a heading', () => {
    const ids = ['problem', 'demo', 'solution', 'hard', 'tradeoffs', 'status', 'contact'];
    const positions = ids.map((id) => caseEn.html.indexOf(`<section id="${id}"`));
    expect(positions.every((p) => p > 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
    for (const id of ids) expect(caseEn.html).toContain(`id="${id}-title"`);
  });

  it('plays the recording only on request and says the sessions are made up', () => {
    const video = caseEn.html.match(/<video\b[^>]*>/)?.[0] ?? '';
    expect(video).toContain('preload="none"');
    expect(video).toContain('controls');
    expect(video).not.toMatch(/autoplay/i);
    expect(video).toMatch(/aria-label="[^"]{20,}"/);
    expect(caseEn.html).toContain('made-up sessions');
    expect(caseTr.html).toContain('uydurma oturumlar');
  });

  it('is linked from the project card in the page language', () => {
    expect(renderPage('en').html).toContain('href="/projects/wsm/"');
    expect(renderPage('tr').html).toContain('href="/tr/projects/wsm/"');
    expect(caseEn.html).toMatch(/<a href="\/tr\/projects\/wsm\/" hrefLang="tr" lang="tr">TR<\/a>/);
  });
});
