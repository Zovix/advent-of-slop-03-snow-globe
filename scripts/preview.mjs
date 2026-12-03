import puppeteer from 'puppeteer-core';

// Captures the finished page at 1200x630, the size AGENTS.md asks for preview.png.
const browser = await puppeteer.launch({
  executablePath: '/usr/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--hide-scrollbars'],
});

const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
await page.goto(process.argv[2] ?? 'http://localhost:4173/', { waitUntil: 'networkidle0', timeout: 60_000 });
await new Promise((r) => setTimeout(r, 2600));

const cx = 600;
const cy = 270;
await page.mouse.move(cx, cy);
await page.mouse.down();
for (let i = 0; i < 16; i += 1) {
  await page.mouse.move(cx + Math.sin(i * 1.7) * 120, cy + Math.cos(i * 2.3) * 60, { steps: 2 });
  await new Promise((r) => setTimeout(r, 24));
}
await page.mouse.up();

// A few seconds on: the swirl is open and the drift has begun, which is the good frame.
await new Promise((r) => setTimeout(r, 6000));
// A share image should not carry transient UI text.
await page.evaluate(() => {
  const s = document.querySelector('#status');
  if (s) s.remove();
});
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: 'public/preview.png' });
console.log('wrote public/preview.png');
await browser.close();
