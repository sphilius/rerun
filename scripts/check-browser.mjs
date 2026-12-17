// Browser check (R3.10): the built game in headless Chromium with no network,
// at OpenGame's five window sizes. For each size: time to Halcyon's first
// frame, nothing wider than the window, the Play button in sight. Then a bot
// plays the five aired episodes in a row from Halcyon, end card to end card (R4.10), buying and fitting parts in the Garage (R5.8), then a Greyling sighting from the City map (R11.4), an investigation and a rescue (R20). Fails on any console error or
// any request that leaves the page's own files.
//
// Needs Playwright with Chromium (not a project dependency, so verify stays
// light): `npx playwright install chromium` once, or a machine that has it.
// Run after `npm run build`: `npm run check:browser [-- <folder for pictures>]`.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { countGlMemory, GPU_TEXTURE_BUDGET } from './gl-memory.mjs';

const DIST = 'dist';
const SIZES = [
  [1024, 640],
  [1366, 768],
  [1920, 1080],
  [2560, 1440],
  [3440, 1440],
];
const FIRST_FRAME_BUDGET_MS = 10_000;
const out = process.argv[2];
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.jpg': 'image/jpeg' };

function loadPlaywright() {
  const req = createRequire(import.meta.url);
  try {
    return req('playwright');
  } catch {
    try {
      const globalRoot = execSync('npm root -g', { encoding: 'utf8' }).trim();
      return createRequire(join(globalRoot, 'noop.js'))('playwright');
    } catch {
      console.error('check-browser: Playwright is not installed. Run `npm i -g playwright && npx playwright install chromium`.');
      process.exit(2);
    }
  }
}

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('check-browser: dist/ missing; run `npm run build` first');
  process.exit(1);
}
if (out) mkdirSync(out, { recursive: true });

const { chromium } = loadPlaywright();
const browser = await chromium.launch();
const failures = [];
const outside = [];

async function page(width, height) {
  const p = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  p.on('pageerror', (e) => errors.push(String(e)));
  // No network at all: only the build's own files answer, from disk.
  await p.route('**/*', (r) => {
    const u = new URL(r.request().url());
    if (u.host !== 'rerun.local') {
      outside.push(u.href);
      return r.abort();
    }
    const f = join(DIST, u.pathname === '/' ? 'index.html' : decodeURIComponent(u.pathname));
    if (!existsSync(f)) return r.fulfill({ status: 404, body: '' });
    return r.fulfill({ status: 200, body: readFileSync(f), contentType: TYPES[extname(f)] ?? 'application/octet-stream' });
  });
  return { p, errors };
}

for (const [w, h] of SIZES) {
  const { p, errors } = await page(w, h);
  const t0 = Date.now();
  await p.goto('http://rerun.local/');
  await p.waitForSelector('.hc-play', { timeout: 30_000 });
  const ms = Date.now() - t0;
  const layout = await p.evaluate(() => {
    const play = document.querySelector('.hc-play').getBoundingClientRect();
    return { wide: document.querySelector('.hc-home').scrollWidth > innerWidth + 1, playInSight: play.bottom <= innerHeight && play.right <= innerWidth && play.top >= 0 };
  });
  if (out) await p.screenshot({ path: join(out, `home-${w}x${h}.png`) });
  const ok = ms <= FIRST_FRAME_BUDGET_MS && !layout.wide && layout.playInSight && errors.length === 0;
  console.log(`${w}x${h}: Halcyon in ${ms} ms, ${layout.wide ? 'WIDER than the window' : 'fits'}, Play ${layout.playInSight ? 'in sight' : 'OUT OF SIGHT'}${errors.length ? `, errors: ${errors.join(' | ')}` : ''}`);
  if (!ok) failures.push(`${w}x${h}`);
  await p.close();
}

{
  // R4.10: the style bot plays the season so far in a row, from Halcyon, going on from each end card to the next episode.
  const [w, h] = [1920, 1080];
  const { p, errors } = await page(w, h);
  // R63: the owner's GPU texture line (17 Dec): the most texture memory alive at once over the season run.
  await p.addInitScript(countGlMemory);
  // R5.8: count every time the Garage opens.
  await p.addInitScript(() => {
    window.__garages = 0;
    window.__investigations = 0;
    new MutationObserver((list) => {
      for (const m of list) for (const n of m.addedNodes) if (n instanceof HTMLElement && n.classList.contains('rr-garage')) window.__garages += 1;
      for (const m of list) for (const n of m.addedNodes) if (n instanceof HTMLElement && n.classList.contains('rr-inv')) window.__investigations += 1;
    }).observe(document, { childList: true, subtree: true });
  });
  await p.goto('http://rerun.local/?bot=style');
  await p.waitForSelector('.hc-play');
  await p.click('.hc-play');
  const names = ['Pilot', 'Previously On', 'Cliffhanger', 'Series Finale, Part 1', 'Series Finale, Part 2'];
  let finale = null;
  for (let i = 0; i < names.length; i++) {
    const t0 = Date.now();
    const end = await p.waitForSelector('.rr-end', { timeout: 180_000 }).catch(() => null);
    const read = (sel) => p.evaluate((q) => [...document.querySelectorAll(q)].map((e) => e.textContent ?? '').join(' / '), sel);
    const title = end ? await read('.rr-end .rr-t-show') : '';
    const score = end ? await read('.rr-e-score') : '';
    const slot = end ? await read('.rr-e-slotname') : '';
    if (out) await p.screenshot({ path: join(out, `ep${i + 1}-end-${w}x${h}.png`) });
    const right = end && title.includes(names[i]);
    console.log(`Episode ${i + 1} with the style bot: ${end ? `end card in ${((Date.now() - t0) / 1000).toFixed(1)} s, ${title}, ${score}, ${slot}` : 'NO END CARD'}${errors.length ? `, errors: ${errors.join(' | ')}` : ''}`);
    if (!right || errors.length) failures.push(`episode ${i + 1}`);
    if (end && i === names.length - 1) finale = { score, code: (await read('.rr-e-code')).trim() };
    if (!end) break;
    await p.click('.rr-e-main');
    await p.waitForSelector('.rr-end', { state: 'detached', timeout: 10_000 }).catch(() => null);
  }
  const gpu = await p.evaluate(() => window.__glMemory?.peak ?? 0);
  console.log(`GPU textures at their peak over the season: ${(gpu / 1e6).toFixed(0)} MB (line ${GPU_TEXTURE_BUDGET / 1e6} MB)`);
  if (!gpu || gpu > GPU_TEXTURE_BUDGET) failures.push('GPU texture line');
  const season = await p.waitForSelector('.hc-season', { timeout: 10_000 }).then((e) => e.textContent()).catch(() => null);
  console.log(`Back on Halcyon: ${season ?? 'NO SEASON LINE'}`);
  if (!season || !season.includes(`${names.length} of ${names.length}`)) failures.push('season line');
  // R5.8: the Garage opened after each episode before a Garage giant (episodes 1 to 3, R8.15), parts were bought, and Halcyon shows the budget.
  const garages = await p.evaluate(() => window.__garages);
  const owned = await p.evaluate(() => JSON.parse(localStorage.getItem('rerun.save') ?? '{}').garage?.owned ?? []);
  const garageLine = await p.evaluate(() => document.querySelector('.hc-garage')?.textContent ?? null);
  console.log(`Garage: opened ${garages} times, parts bought: ${owned.join(', ') || 'none'}; Halcyon: ${garageLine ?? 'NO GARAGE LINE'}`);
  if (garages < 3 || owned.length === 0 || !garageLine) failures.push('garage');
  if (out) await p.screenshot({ path: join(out, `home-after-season-${w}x${h}.png`) });
  // R11.4: the City map (C) has all eleven sightings open after the season; the style bot answers the first, and the end card goes back to the map.
  await p.keyboard.press('c');
  const map = await p.waitForSelector('.cm-map', { timeout: 10_000 }).catch(() => null);
  const before = map ? await p.evaluate(() => document.querySelector('.cm-sum')?.textContent ?? '') : '';
  if (out && map) await p.screenshot({ path: join(out, `city-map-${w}x${h}.png`) });
  await p.click('.cm-play').catch(() => null);
  const t1 = Date.now();
  const sideEnd = await p.waitForSelector('.rr-end', { timeout: 120_000 }).catch(() => null);
  const sideTitle = sideEnd ? await p.evaluate(() => document.querySelector('.rr-end .rr-t-show')?.textContent ?? '') : '';
  const sideScore = sideEnd ? await p.evaluate(() => document.querySelector('.rr-e-score')?.textContent ?? '') : '';
  if (out && sideEnd) await p.screenshot({ path: join(out, `sighting-end-${w}x${h}.png`) });
  await p.click('.rr-e-main').catch(() => null);
  const back = await p.waitForSelector('.cm-map', { timeout: 10_000 }).catch(() => null);
  const after = back ? await p.evaluate(() => document.querySelector('.cm-sum')?.textContent ?? '') : '';
  // R20: an investigation (the bot looks at the clues, makes the right call and plays the ambush) and a rescue, each from its pin, each back on the map.
  const side = async (id) => {
    await p.click(`[data-sighting="${id}"]`).catch(() => null);
    await p.click('.cm-play').catch(() => null);
    const t = Date.now();
    const end = await p.waitForSelector('.rr-end', { timeout: 120_000 }).catch(() => null);
    const title = end ? await p.evaluate(() => document.querySelector('.rr-end .rr-t-show')?.textContent ?? '') : '';
    if (out && end) await p.screenshot({ path: join(out, `${id}-end-${w}x${h}.png`) });
    await p.click('.rr-e-main').catch(() => null);
    await p.waitForSelector('.cm-map', { timeout: 10_000 }).catch(() => null);
    const saved = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('rerun.save') ?? '{}').episodes ?? {}));
    const asked = (await p.evaluate(() => window.__investigations)) > 0;
    return { asked, end: !!end, title, secs: ((Date.now() - t) / 1000).toFixed(1), saved };
  };
  const inv = await side('side-arcade-3');
  const res = await side('side-funland-2');
  const final = await p.evaluate(() => document.querySelector('.cm-sum')?.textContent ?? '');
  console.log(`Investigation: ${inv.asked ? 'clues and call shown' : 'NO INVESTIGATION SCREEN'}, ${inv.end ? `end card in ${inv.secs} s, ${inv.title}` : 'NO END CARD'}, ambush saved: ${inv.saved.includes('side-arcade-3-ambush')}; rescue: ${res.end ? `end card in ${res.secs} s, ${res.title}` : 'NO END CARD'}; map after: ${final}`);
  if (!inv.asked || !inv.end || !inv.saved.includes('side-arcade-3-ambush') || !res.end || !res.saved.includes('side-funland-2') || !final.startsWith('3 of 11')) failures.push('side missions');
  await p.keyboard.press('Escape');
  const seasonAfter = await p.waitForSelector('.hc-season', { timeout: 10_000 }).then((e) => e.textContent()).catch(() => null);
  console.log(`City map: ${before || 'NO MAP'}; sighting: ${sideEnd ? `end card in ${((Date.now() - t1) / 1000).toFixed(1)} s, ${sideTitle}, ${sideScore}` : 'NO END CARD'}; map after: ${after || 'NOT BACK ON THE MAP'}${errors.length ? `, errors: ${errors.join(' | ')}` : ''}`);
  const scoreOf = (line) => line?.match(/season score (\d+)/)?.[1];
  if (!before.startsWith('0 of 11') || !sideTitle.includes('Sighting') || !after.startsWith('1 of 11') || scoreOf(seasonAfter) !== scoreOf(season) || errors.length) failures.push('sighting');
  await p.close();

  // R6.10: the finale's share link, opened in a fresh tab with nothing saved, re-runs in the Director's Room and is watched to the same score.
  if (finale) {
    const { p: q, errors: qErrors } = await page(w, h);
    const t0 = Date.now();
    await q.goto(`http://rerun.local/#watch=${finale.code.replace(/-/g, '')}`);
    const notice = await q.waitForSelector('.dr-notice', { timeout: 30_000 }).then((e) => e.textContent()).catch(() => null);
    const cleared = !q.url().includes('#');
    if (out) await q.screenshot({ path: join(out, `room-opened-${w}x${h}.png`) });
    await q.click('.dr-new .dr-watch').catch(() => null);
    // S skips the story scenes (the fights still play at watching pace).
    const skipper = setInterval(() => void q.keyboard.press('s').catch(() => null), 500);
    const end = await q.waitForSelector('.rr-end', { timeout: 600_000 }).catch(() => null);
    clearInterval(skipper);
    const score = end ? await q.evaluate(() => document.querySelector('.rr-e-score')?.textContent ?? '') : '';
    if (out) await q.screenshot({ path: join(out, `watch-finale-end-${w}x${h}.png`) });
    const same = score === finale.score && notice?.startsWith('Opened episode 5');
    console.log(`Finale share link: ${notice ?? 'NO NOTICE'}; hash ${cleared ? 'cleared' : 'LEFT IN THE ADDRESS'}; watched to ${score || 'NO END CARD'} in ${((Date.now() - t0) / 1000).toFixed(0)} s (played: ${finale.score})${qErrors.length ? `, errors: ${qErrors.join(' | ')}` : ''}`);
    if (!same || !cleared || qErrors.length) failures.push('shared finale link');
    await q.close();
  } else failures.push('no finale code');
}

await browser.close();
if (outside.length) {
  console.error(`check-browser: FAIL, requests left the build: ${outside.slice(0, 5).join(', ')}`);
  process.exit(1);
}
if (failures.length) {
  console.error(`check-browser: FAIL at ${failures.join(', ')}`);
  process.exit(1);
}
console.log('check-browser: all sizes, the five aired episodes, a sighting, an investigation, a rescue and a shared finale link pass, with no network');
