// Fails verify if the release build (dist-release/, the one itch.io gets) still carries a dev tool,
// or breaks the size budget. Run after `npm run build:release`.
// The dev tools are the `?debug=`, `?film=` and `?bot=` switches and the playtest timings in Settings
// (src/app/devtools.ts). When dist/ is there too, the same marks must be found in it, so this check
// cannot go quiet because a mark was renamed.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const RELEASE = 'dist-release';
const FULL = 'dist';
const BUDGET_BYTES = 50_000_000; // Batch 17 Dec (owner's card, 14:03 UTC): 50 MB, for the 48.5 MB assets line. R63 (owner, 17 Dec 11:11 UTC): 48 MB decimal; was 69 MiB (R61.5) for the 1080p films, which now stream from the Pages site (owner, 17 Dec)
const MAX_FILES = 25000;

const MARKS = [
  ['the ?debug= switch', /get\(["'`]debug["'`]\)/],
  ['the ?film= switch', /get\(["'`]film["'`]\)/],
  ['the ?bot= switch', /get\(["'`]bot["'`]\)/],
  ['the film build', /__filmReady/],
  ['the debug battle screen', /startDebugBattle/],
  ['the playtest timings switch', /Record playtest timings/],
  ['the playtest timings table', /RERUN playtest timings/],
];
const CHUNKS = /^(debugBattle|film)-/;

if (!existsSync(join(RELEASE, 'index.html'))) {
  console.error('check-release: dist-release/index.html missing; run `npm run build:release` first');
  process.exit(1);
}

const walk = (dir, out = []) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
};
const scripts = (dir) =>
  walk(dir)
    .filter((p) => /\.(js|html)$/.test(p))
    .map((p) => ({ p, text: readFileSync(p, 'utf8') }));

const problems = [];
const files = walk(RELEASE);
const bytes = files.reduce((n, p) => n + statSync(p).size, 0);
if (bytes > BUDGET_BYTES) problems.push(`${(bytes / 1e6).toFixed(2)} MB is over the 50 MB budget`);
if (files.length > MAX_FILES) problems.push(`${files.length} files is over ${MAX_FILES}`);
for (const p of files) if (CHUNKS.test(p.split(/[\\/]/).pop())) problems.push(`a dev tool's chunk is in the build: ${p}`);
// R63: files only the dev tools use (manifest `devOnly`) stay out of the release build.
const { assets } = JSON.parse(readFileSync('assets/manifest.json', 'utf8'));
for (const a of assets) if (a.devOnly && existsSync(join(RELEASE, 'assets', a.file))) problems.push(`a dev-only asset is in the build: ${a.file}`);
const release = scripts(RELEASE);
for (const [what, mark] of MARKS) for (const { p, text } of release) if (mark.test(text)) problems.push(`${what} is in ${p}`);

if (existsSync(join(FULL, 'index.html'))) {
  const full = scripts(FULL);
  for (const [what, mark] of MARKS) if (!full.some(({ text }) => mark.test(text))) problems.push(`${what} is not found in dist/ either, so its mark no longer checks anything`);
}

if (problems.length) {
  console.error('check-release: FAILED');
  for (const p of problems) console.error(`  ${p}`);
  process.exit(1);
}
console.log(`check-release: ${files.length} files, ${(bytes / 1e6).toFixed(2)} MB, no dev tools`);
