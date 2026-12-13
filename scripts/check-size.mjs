// Fails verify if the build breaks OpenGame's limits.
// Hard limits (rules): 4.0 GB packed, 5.0 GB unpacked, 25,000 files.
// Warning target: under 50 MB before first frame (a warning on the jam page, not a rule). R61.5 (owner, 12 Dec): the build may
// pass it so the episode films ship at 1080p; they load only when they play, so the first frame is unchanged. Budget 69 MB.
import { readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const DIST = 'dist';
const BUDGET_BYTES = 69 * 1024 * 1024;
const MAX_FILES = 25000;

if (!existsSync(DIST)) {
  console.error('check-size: dist/ missing; run the build first');
  process.exit(1);
}

let bytes = 0;
let files = 0;
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) walk(p);
    else {
      bytes += s.size;
      files += 1;
    }
  }
};
walk(DIST);

const mb = (bytes / 1024 / 1024).toFixed(2);
console.log(`check-size: ${files} files, ${mb} MB (budget 69 MB, ${MAX_FILES} files)`);
if (bytes > BUDGET_BYTES || files > MAX_FILES) {
  console.error('check-size: FAIL, build is over budget');
  process.exit(1);
}
