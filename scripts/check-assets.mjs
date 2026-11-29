import { loadManifest, shippedFiles, validate } from './manifest-lib.mjs';

const problems = validate(loadManifest(), shippedFiles());
if (problems.length) {
  console.error(`check-assets: FAIL\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`check-assets: ${shippedFiles().length} shipped files, all logged`);
