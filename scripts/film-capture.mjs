// R19: captures one trailer shot from the film build, frame by frame: the page's clock is stepped one animation frame
// at a time and every frame is saved, so slow machines still give smooth, exact 60 fps.
// R32: the stepped clock fires an animation frame every 16 ms, so each capture steps exactly 16 ms. A step of 1000/60
// rounded up to 17 ms, and every 16th capture then held two animation frames: a double step, seen as judder. A shot's
// time in ms lands on frame ms / 16 (the film plays at 0.96 of real speed).
// Usage: node scripts/film-capture.mjs <base url> <shot> <seconds> <out folder> [width height]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

const req = createRequire(import.meta.url);
let pw;
try {
  pw = req('playwright');
} catch {
  pw = createRequire(join(execSync('npm root -g', { encoding: 'utf8' }).trim(), 'noop.js'))('playwright');
}
const [base, shot, seconds, out, width = '1920', height = '1080'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await pw.chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--autoplay-policy=no-user-gesture-required'] });
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } });
page.on('pageerror', (e) => console.error('page error:', String(e)));
await page.clock.install();
await page.goto(`${base}?film=${shot}`);
await page.waitForFunction(() => window.__filmReady === true, null, { timeout: 120_000 });
await page.waitForTimeout(1500);
await page.clock.pauseAt(Date.now() + 5000);
await page.evaluate(() => window.__filmGo());
// R61: STEP=32 captures every other frame (30 fps of the same shot); frames played back slower than they were stepped give slow motion
// (STEP=16 played at 30 fps is half speed). `seconds` stays the shot's length at 60 frames of 16 ms.
const STEP_MS = Number(process.env.STEP ?? 16);
const frames = Math.round((Number(seconds) * 60 * 16) / STEP_MS);
for (let f = 0; f < frames; f++) {
  await page.clock.runFor(STEP_MS);
  await page.screenshot({ path: join(out, `${String(f).padStart(5, '0')}.png`) });
  if (f % 60 === 0) process.stdout.write(`${shot} ${f}/${frames}\r`);
}
await browser.close();
console.log(`\n${shot}: ${frames} frames in ${out}`);
