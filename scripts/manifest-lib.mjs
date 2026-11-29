// Shared by check-assets.mjs and models-used.mjs.
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

export const MANIFEST = 'assets/manifest.json';
export const SHIPPED_DIR = 'public/assets';
// OpenGame Jam #1 kickoff: 17 Nov 2026, 9 pm PT. Assets must be made after it.
export const KICKOFF = '2026-11-17';
// Sponsors whose tracks open when their model is listed under "models used".
export const SPONSORS = ['elevenlabs', 'meshy', 'fal'];
export const PROVIDERS = [...SPONSORS, 'hand-made', 'procedural', 'other'];

export function loadManifest() {
  const data = JSON.parse(readFileSync(MANIFEST, 'utf8'));
  if (!Array.isArray(data.assets)) throw new Error(`${MANIFEST}: "assets" must be an array`);
  return data.assets;
}

export function shippedFiles() {
  if (!existsSync(SHIPPED_DIR)) return [];
  const out = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else if (name !== '.gitkeep') out.push(relative(SHIPPED_DIR, p).split(sep).join('/'));
    }
  };
  walk(SHIPPED_DIR);
  return out;
}

/** Returns a list of problems; empty means the manifest is valid. */
export function validate(assets, files) {
  const problems = [];
  const seen = new Set();
  assets.forEach((a, i) => {
    const where = `asset ${i} (${a?.file ?? 'no file'})`;
    for (const key of ['file', 'provider', 'model', 'prompt', 'date']) {
      if (typeof a?.[key] !== 'string' || a[key].trim() === '') problems.push(`${where}: missing "${key}"`);
    }
    if (typeof a?.file === 'string') {
      if (seen.has(a.file)) problems.push(`${where}: listed twice`);
      seen.add(a.file);
      if (!files.includes(a.file)) problems.push(`${where}: no such file in ${SHIPPED_DIR}`);
    }
    if (typeof a?.provider === 'string' && !PROVIDERS.includes(a.provider)) {
      problems.push(`${where}: provider must be one of ${PROVIDERS.join(', ')}`);
    }
    if (typeof a?.date === 'string') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date)) problems.push(`${where}: date must be YYYY-MM-DD`);
      else if (a.date < KICKOFF) problems.push(`${where}: made before the jam kickoff (${KICKOFF})`);
    }
    if (SPONSORS.includes(a?.provider) && a?.ownAccount !== true) {
      problems.push(`${where}: sponsor assets must be made on the owner's own account (set "ownAccount": true)`);
    }
  });
  for (const f of files) if (!seen.has(f)) problems.push(`${SHIPPED_DIR}/${f}: shipped but not in ${MANIFEST}`);
  return problems;
}

/** The submission's "models used" list: one line per provider and model, with asset counts. */
export function modelsUsed(assets) {
  const counts = new Map();
  for (const a of assets) {
    if (a.provider === 'hand-made' || a.provider === 'procedural') continue;
    const key = `${a.provider}: ${a.model}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return [...counts.entries()].sort().map(([k, n]) => `${k} (${n} asset${n === 1 ? '' : 's'})`);
}
