import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { writeFileSync } from 'node:fs';

const OUT = '.shots/probe';
mkdirSync(OUT, { recursive: true });

const variants = [
  { name: '0-baseline', apply: () => {} },
  { name: '1-no-flakes', apply: () => { window.__globe.flakes.points.visible = false; } },
  { name: '2-no-transmission', apply: () => { window.__globe.glass.material.transmission = 0; window.__globe.glass.material.opacity = 0.25; window.__globe.glass.material.transparent = true; window.__globe.glass.material.needsUpdate = true; } },
  { name: '3-no-envmap', apply: () => { window.__globe.glass.material.envMapIntensity = 0; window.__globe.glass.material.needsUpdate = true; } },
  { name: '4-no-rim', apply: () => { for (const o of window.__globe.scene.children[0].children) if (o.isMesh && o.material?.isShaderMaterial) o.visible = false; } },
  { name: '5-no-glass', apply: () => { window.__globe.glass.visible = false; } },
];

const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

const results = [];
for (const v of variants) {
  const page = await browser.newPage();
  await page.setViewport({ width: 1000, height: 820, deviceScaleFactor: 1 });
  await page.goto('http://localhost:4173/?debug=1', { waitUntil: 'networkidle0' });
  await new Promise((r) => setTimeout(r, 2200));
  await page.evaluate(v.apply);
  await new Promise((r) => setTimeout(r, 700));
  const file = `${OUT}/${v.name}.png`;
  await page.screenshot({ path: file });
  results.push({ variant: v.name, file });
  await page.close();
}
writeFileSync(`${OUT}/manifest.json`, JSON.stringify(results, null, 2));
console.log('done');
await browser.close();
