import { readFileSync } from 'node:fs';
import { SCRIPTS, spokenLines } from '../src/story';

const manifest = JSON.parse(readFileSync('assets/manifest.json', 'utf8')) as { assets: { use?: string }[] };
const voiced = new Set(manifest.assets.map((a) => a.use).filter(Boolean));
const rows = Object.values(SCRIPTS).flatMap((s) => spokenLines(s).map((l) => ({ episode: s.episode, ...l, done: voiced.has(l.use) })));
const missing = rows.filter((r) => !r.done);

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(missing.map((r) => ({ use: r.use, voice: r.voice, episode: r.episode, text: r.line.text.trim() })), null, 2));
} else {
  const byVoice = new Map<string, { lines: number; chars: number; missing: number }>();
  for (const r of rows) {
    const v = byVoice.get(r.voice) ?? { lines: 0, chars: 0, missing: 0 };
    v.lines += 1;
    v.chars += r.line.text.trim().length;
    if (!r.done) v.missing += 1;
    byVoice.set(r.voice, v);
  }
  for (const [voice, v] of [...byVoice].sort()) console.log(`${voice.padEnd(26)} ${String(v.lines).padStart(3)} lines ${String(v.chars).padStart(5)} chars ${v.missing ? `${v.missing} need a take` : 'all voiced'}`);
  const chars = missing.reduce((n, r) => n + r.line.text.trim().length, 0);
  console.log(`\n${rows.length - missing.length} of ${rows.length} lines voiced; ${missing.length} need a take (${chars} characters).`);
  const current = new Set(rows.map((r) => r.use));
  const stale = [...voiced].filter((u) => u!.startsWith('voice:') && !current.has(u!));
  if (stale.length) console.log(`${stale.length} voice takes no longer match a line (rewritten or cut): ${stale.join(', ')}`);
  for (const r of missing.slice(0, process.argv.includes('--all') ? missing.length : 0)) console.log(`${r.use}  ${r.line.text.trim()}`);
}
