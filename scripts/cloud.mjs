import puppeteer from 'puppeteer-core';

// Measures how high the cloud gets after a rattle: peak flake height, the share
// reaching the upper globe, and how fast it all settles back down.
// The containment sphere tops out at y = 0.945, so `peak` is out of that.
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

const page = await browser.newPage();
await page.setViewport({ width: 1000, height: 820, deviceScaleFactor: 1 });
await page.goto(`${process.argv[2] ?? 'http://localhost:4173/'}?debug=1`, { waitUntil: 'networkidle0', timeout: 60_000 });
await new Promise((r) => setTimeout(r, 2200));

const read = () =>
  page.evaluate(() => ({ ...window.__globe.flakes.stats(), ...window.__globe.telemetry }));

const before = await read();
console.log('at rest, before shaking:', JSON.stringify(before));

const cx = 500;
const cy = 380;
await page.mouse.move(cx, cy);
await page.mouse.down();
for (let i = 0; i < 16; i += 1) {
  await page.mouse.move(cx + Math.sin(i * 1.7) * 120, cy + Math.cos(i * 2.3) * 62, { steps: 2 });
  await new Promise((r) => setTimeout(r, 26));
}
await page.mouse.up();

// Sample fast during the shake: the swirl oscillates at a couple of Hz, and a
// slow poll lands on its zero crossings and makes it look dead.
let omegaMax = 0;
const fast = setInterval(async () => {
  try {
    const o = await page.evaluate(() => window.__globe.telemetry.omega);
    if (o > omegaMax) omegaMax = o;
  } catch {
    /* page closing */
  }
}, 60);

console.log('\n t(s)   peak    low   meanY   >0.45   >-0.05  airborne | energy accel');
const t0 = Date.now();
let shotDone = false;
for (let i = 0; i < 18; i += 1) {
  await new Promise((r) => setTimeout(r, 3000));
  const s = await read();
  const t = (Date.now() - t0) / 1000;
  console.log(
    `${t.toFixed(1).padStart(5)}s  ${s.peak.toFixed(2)}  ${s.low.toFixed(2)}   ${s.meanY.toFixed(2)}   ${(s.top * 100).toFixed(0).padStart(4)}%    ${(s.mid * 100).toFixed(0).padStart(4)}%     ${(s.airborne * 100).toFixed(0).padStart(3)}%  |  ${s.energy.toFixed(2)}   ${s.accelLen.toFixed(2)}`,
  );
  if (!shotDone && t > 4) {
    shotDone = true;
    await page.screenshot({ path: '.shots/cloud-4s.png' });
  }
}
clearInterval(fast);
console.log(`\npeak swirl during the shake: ${omegaMax.toFixed(2)} rad/s`);
await page.screenshot({ path: '.shots/cloud-20s.png' });
await browser.close();
