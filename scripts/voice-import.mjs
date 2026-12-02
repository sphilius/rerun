// R7: brings voiced lines into the game. Input: a JSON list of takes
// [{ use, src, voice, voiceId, prompt, flow, generation }], where src is the
// downloaded mp3. Each take is re-encoded to mono 64 kbps (voice cap 300 KB),
// copied to public/assets/voice/<name>.mp3 and logged in assets/manifest.json.
// A use already in the manifest is replaced (a retake), never duplicated.
// Usage: node scripts/voice-import.mjs takes.json && npm run assets:index
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const takes = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const manifest = JSON.parse(readFileSync('assets/manifest.json', 'utf8'));
const date = new Date().toISOString().slice(0, 10);
mkdirSync('public/assets/voice', { recursive: true });

for (const t of takes) {
  if (!/^voice:[a-z0-9-]+-[0-9a-f]{8}$/.test(t.use)) throw new Error(`not a voice use: ${t.use}`);
  const file = `voice/${t.use.slice('voice:'.length)}.mp3`;
  execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', t.src, '-ac', '1', '-ar', '44100', '-b:a', '64k', `public/assets/${file}`]);
  const entry = {
    file,
    use: t.use,
    provider: 'elevenlabs',
    model: 'eleven_v4',
    prompt: t.prompt,
    voice: `${t.voice} (${t.voiceId})`,
    date,
    ownAccount: true,
    flow: t.flow,
    generation: t.generation,
    post: t.post ?? 'ffmpeg: mono 44.1 kHz 64 kbps',
  };
  const at = manifest.assets.findIndex((a) => a.use === t.use);
  if (at >= 0) manifest.assets[at] = entry;
  else manifest.assets.push(entry);
}
writeFileSync('assets/manifest.json', `${JSON.stringify(manifest, null, 2)}\n`);
console.log(`${takes.length} voice takes imported.`);
