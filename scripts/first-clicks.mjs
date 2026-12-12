// First clicks (R15.5): a naive player opens the built game with no network and
// clicks what is in front of them: the lit button when the screen coaches one,
// else Play, else a story line, else the first action on the menu. OpenGame's
// automated playtest stopped at its 15th action before the Pilot's first fight
// began; this fails unless, within 10 clicks, a hit lands, the ratings rise, a
// colour mix plays and a sound starts. Also fails on a console error or a
// request that leaves the page's own files.
//
// Run after `npm run build`: `npm run check:first-clicks [-- <folder for pictures>]`.
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join } from 'node:path';

const DIST = 'dist';
const BUDGET = 10;
const out = process.argv[2];
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.jpg': 'image/jpeg' };

function loadPlaywright() {
  const req = createRequire(import.meta.url);
  try {
    return req('playwright');
  } catch {
    const globalRoot = execSync('npm root -g', { encoding: 'utf8' }).trim();
    return createRequire(join(globalRoot, 'noop.js'))('playwright');
  }
}

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('first-clicks: dist/ missing; run `npm run build` first');
  process.exit(1);
}
if (out) mkdirSync(out, { recursive: true });

const { chromium } = loadPlaywright();
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
const errors = [];
const outside = [];
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
p.on('pageerror', (e) => errors.push(String(e)));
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
// Counts every sound the page starts.
await p.addInitScript(() => {
  window.__sounds = 0;
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...a) {
    window.__sounds += 1;
    return start.apply(this, a);
  };
});
await p.goto('http://rerun.local/');
await p.waitForSelector('.hc-play', { timeout: 30_000 });

const firsts = { hit: 0, ratings: 0, mix: 0, sound: 0 };
const steps = [];
const pops = new Set();
let lastRatings = null;
const look = () =>
  p.evaluate(() => {
    const vis = (q) => [...document.querySelectorAll(q)].find((e) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden');
    const log = [...document.querySelectorAll('.rr-log .rr-line')].map((e) => e.textContent ?? '').join(' / ');
    return {
      log,
      ratings: document.querySelector('.rr-ratings .rr-gauge')?.getAttribute('data-ratings') ?? null,
      sounds: window.__sounds,
      pop: document.querySelector('.rr-pop')?.textContent ?? '',
      coach: document.querySelector('.rr-coach.on')?.textContent ?? '',
      can: {
        glow: !!vis('.rr-act.rr-glow'),
        play: !!vis('.hc-play'),
        speech: !!vis('.rr-speech.on'),
        scene: !!vis('.rr-scene'),
        titles: !!vis('.op-titles'),
        film: !!vis('.rr-film-play'),
        act: !!vis('.rr-menu .rr-act'),
      },
    };
  });
const note = (n, s) => {
  if (!firsts.hit && /strikes for \d+|: .+! \d+ damage/.test(s.log)) firsts.hit = n;
  if (!firsts.mix && /Violet Lance|Sunburst|Amber Quake|Ruby Rush|Seafoam Shield|Teal Tide|Lilac Lock|Lime Spark|Coral Confetti|Mint Encore/.test(s.log)) firsts.mix = n;
  const r = s.ratings === null ? null : Number(s.ratings);
  if (!firsts.ratings && r !== null && lastRatings !== null && r > lastRatings) firsts.ratings = n;
  if (s.pop) pops.add(s.pop);
  if (r !== null) lastRatings = r;
  if (!firsts.sound && s.sounds > 0) firsts.sound = n;
};

let clicks = 0;
let played = false;
const deadline = Date.now() + 240_000;
while (clicks < BUDGET + 2 && Date.now() < deadline && !(firsts.hit && firsts.mix && firsts.ratings && firsts.sound)) {
  const s = await look();
  note(clicks, s);
  let target = null;
  if (s.can.glow) target = '.rr-act.rr-glow';
  else if (s.can.play && !played) target = '.hc-play';
  else if (s.can.speech) target = '.rr-speech.on';
  else if (s.can.scene) target = '.rr-scene';
  else if (s.can.titles) target = '.op-titles';
  else if (s.can.film) target = '.rr-film-play';
  else if (s.can.act) target = '.rr-menu .rr-act';
  if (!target) {
    await p.waitForTimeout(250);
    continue;
  }
  await p.locator(target).first().click({ timeout: 5_000 }).catch(() => undefined);
  played ||= target === '.hc-play';
  clicks += 1;
  steps.push(`${clicks}. ${target}${s.coach ? ` (coach: ${s.coach})` : ''}`);
  if (out) await p.screenshot({ path: join(out, `click-${String(clicks).padStart(2, '0')}.png`) });
  await p.waitForTimeout(400);
}
// Let the last click's animation play out, then read once more.
for (let i = 0; i < 40 && !(firsts.hit && firsts.mix && firsts.ratings && firsts.sound); i++) {
  await p.waitForTimeout(250);
  note(clicks, await look());
}

console.log(steps.join('\n'));
const show = (k) => (firsts[k] ? `click ${firsts[k]}` : 'NOT within the run');
console.log(`first hit: ${show('hit')}; ratings up: ${show('ratings')} (pops seen: ${[...pops].join(' ') || 'none'}); colour mix: ${show('mix')}; first sound: ${show('sound')}`);
const late = Object.entries(firsts).filter(([, n]) => !n || n > BUDGET);
if (errors.length) console.log(`errors: ${errors.join(' | ')}`);
if (outside.length) console.log(`requests outside the page: ${outside.join(' ')}`);
await browser.close();
if (late.length || errors.length || outside.length) {
  console.error(`first-clicks: FAIL${late.length ? ` (${late.map(([k]) => k).join(', ')} not within ${BUDGET} clicks)` : ''}`);
  process.exit(1);
}
console.log(`first-clicks: ok, all four within ${BUDGET} clicks`);
