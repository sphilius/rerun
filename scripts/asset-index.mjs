// Writes src/app/assets/index.gen.ts from the manifest's "use" fields.
import { writeFileSync } from 'node:fs';
import { INDEX_FILE, indexSource, loadManifest } from './manifest-lib.mjs';

writeFileSync(INDEX_FILE, indexSource(loadManifest()));
console.log(`asset-index: wrote ${INDEX_FILE}`);
