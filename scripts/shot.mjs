import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';

const kind0 = process.argv[3] ?? 'desktop';
const OUT = `.shots/${kind0}`;
mkdirSync(OUT, { recursive: true });

const url = process.argv[2] ?? 'http://localhost:4173/';
const kind = process.argv[3] ?? 'desktop';
const viewports = {
  desktop: { width: 1000, height: 820, deviceScaleFactor: 1 },
  wide: { width: 1200, height: 630, deviceScaleFactor: 1 },
  phone: { width: 414, height: 830, deviceScaleFactor: 2 },
};
const viewport = viewports[kind] ?? viewports.desktop;

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: [
    '--no-sandbox',
    '--disable-dev-shm-usage',
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--hide-scrollbars',
  ],
});

const page = await browser.newPage();
await page.setViewport(viewport);

const logs = [];
page.on('console', (m) => logs.push(`${m.type()}: ${m.text()}`));
page.on('pageerror', (e) => logs.push(`pageerror: ${e.message}`));
page.on('requestfailed', (r) => logs.push(`requestfailed: ${r.url()} ${r.failure()?.errorText}`));

await page.goto(url, { waitUntil: 'networkidle0', timeout: 60_000 });
await new Promise((r) => setTimeout(r, 2500));
await page.screenshot({ path: `${OUT}/1-rest.png` });
if (kind === 'phone') {
  const layout = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    innerW: window.innerWidth,
    canvasW: document.querySelector('#globe')?.clientWidth,
  }));
  console.log(JSON.stringify({ layout }));
}

// Rattle: grab the glass and jitter it, then let go.
const cx = Math.round(viewport.width / 2);
const cy = Math.round(viewport.height * 0.45);
await page.mouse.move(cx, cy);
await page.mouse.down();
for (let i = 0; i < 14; i += 1) {
  const dx = Math.sin(i * 1.6) * 90;
  const dy = Math.cos(i * 2.1) * 46;
  await page.mouse.move(cx + dx, cy + dy, { steps: 2 });
  await new Promise((r) => setTimeout(r, 26));
}
await page.mouse.up();
await new Promise((r) => setTimeout(r, 320));
await page.screenshot({ path: `${OUT}/2-shaken.png` });

await new Promise((r) => setTimeout(r, 4000));
await page.screenshot({ path: `${OUT}/3-swirl.png` });

await new Promise((r) => setTimeout(r, 12_000));
await page.screenshot({ path: `${OUT}/4-settling.png` });

await new Promise((r) => setTimeout(r, 25_000));
await page.screenshot({ path: `${OUT}/5-settled.png` });

const diag = await page.evaluate(() => {
  const canvas = document.querySelector('#globe');
  return {
    canvasShown: canvas ? getComputedStyle(canvas).display : 'missing',
    fallback: document.querySelector('#fallback')?.textContent ?? '',
    fallbackHidden: document.querySelector('#fallback')?.hidden,
    hint: document.querySelector('#hint')?.className ?? '',
    status: document.querySelector('#status')?.textContent ?? '',
    badge: !!document.querySelector('advent-badge'),
  };
});

const gl = await page.evaluate(() => {
  const c = document.createElement('canvas');
  const g = c.getContext('webgl2');
  return g ? { ok: true, debug: g.getExtension('WEBGL_debug_renderer_info')?.getUnmaskedRendererWebGL2SI?.() } : { ok: false };
});

console.log(JSON.stringify({ diag, gl, logs }, null, 2));
await browser.close();
