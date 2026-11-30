import { existsSync, readFileSync } from 'node:fs';
import { INDEX_FILE, indexSource, loadManifest, shippedFiles, validate } from './manifest-lib.mjs';

const assets = loadManifest();
const problems = validate(assets, shippedFiles());
if (!existsSync(INDEX_FILE) || readFileSync(INDEX_FILE, 'utf8') !== indexSource(assets)) {
  problems.push(`${INDEX_FILE} is out of date with the manifest: run \`npm run assets:index\``);
}
if (problems.length) {
  console.error(`check-assets: FAIL\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`check-assets: ${shippedFiles().length} shipped files, all logged; ${assets.filter((a) => a.use).length} in the game's index`);
