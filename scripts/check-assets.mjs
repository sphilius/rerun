import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { INDEX_FILE, SHIPPED_DIR, sizeProblems, indexSource, loadManifest, shippedFiles, validate } from './manifest-lib.mjs';

const assets = loadManifest();
const files = shippedFiles();
const problems = validate(assets, files);
problems.push(...sizeProblems(assets, Object.fromEntries(files.map((f) => [f, statSync(join(SHIPPED_DIR, f)).size]))));
if (!existsSync(INDEX_FILE) || readFileSync(INDEX_FILE, 'utf8') !== indexSource(assets)) {
  problems.push(`${INDEX_FILE} is out of date with the manifest: run \`npm run assets:index\``);
}
if (problems.length) {
  console.error(`check-assets: FAIL\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`check-assets: ${shippedFiles().length} shipped files, all logged; ${assets.filter((a) => a.use).length} in the game's index`);
