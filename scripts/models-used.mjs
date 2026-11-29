// Prints the "models used" list for the OpenGame submission form.
import { loadManifest, modelsUsed } from './manifest-lib.mjs';

const lines = modelsUsed(loadManifest());
console.log(lines.length ? lines.join('\n') : '(no generated assets yet)');
