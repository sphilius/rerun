import { describe, expect, it } from 'vitest';
import jsQR from 'jsqr';
import { runReplay } from '../src/sim/core';
import { EPISODES, EPISODE_VERSION, episodeFromRulesId, episodeRules, withAudience, withReel } from '../src/sim/episode';
import { EPISODE_BOTS, runEpisodeBot } from '../src/bots/episodeBots';
import { episodeCodec } from '../src/save/episodeCodec';
import { decodeShareCode, encodeShareCode } from '../src/save/shareCode';
import { codeFromHash, shareLink } from '../src/director/link';
import { qrMatrix, qrSvg } from '../src/director/qr';

/** R6.7: share links and QR codes. A QR is read back with jsQR, a decoder written apart from the encoder. */
const readQr = (text: string): string | null => {
  const m = qrMatrix(text);
  const scale = 4;
  const size = (m.length + 8) * scale;
  const px = new Uint8ClampedArray(size * size * 4).fill(255);
  m.forEach((row, r) =>
    row.forEach((dark, c) => {
      if (!dark) return;
      for (let y = 0; y < scale; y++) for (let x = 0; x < scale; x++) {
        const i = (((r + 4) * scale + y) * size + (c + 4) * scale + x) * 4;
        px[i] = px[i + 1] = px[i + 2] = 0;
      }
    }),
  );
  return jsQR(px, size, size)?.data ?? null;
};

const ep = withAudience(withReel(EPISODES['series-finale']!, ['violet', 'teal', 'lime']), 3);
const run = runEpisodeBot(ep, EPISODE_BOTS[2]!, 11);
const code = encodeShareCode({ rules: episodeRules(ep).id, version: EPISODE_VERSION, seed: 11, inputs: run.inputs }, episodeCodec);
const BASE = 'https://play.example.test/games/rerun/index.html?from=jam#old';

describe('share links (R6.7)', () => {
  it('are the page address without its query or hash, then #watch= and the code', () => {
    const link = shareLink(BASE, code);
    expect(link.startsWith('https://play.example.test/games/rerun/index.html#watch=')).toBe(true);
    expect(link).not.toContain('?from');
    expect(link.split('#watch=')[1]).toBe(code.replace(/-/g, ''));
  });

  it('give the code back from the hash, which decodes to the same replay', () => {
    const back = codeFromHash(new URL(shareLink(BASE, code)).hash)!;
    expect(back).toBe(code);
    expect(decodeShareCode(back, episodeCodec)).toEqual(decodeShareCode(code, episodeCodec));
    expect(codeFromHash('#watch=' + code.toLowerCase())).toBe(code);
  });

  it('carry nothing when the hash has no code', () => {
    for (const h of ['', '#', '#watch=', '#other=ABCD', '#watch=AB CD', 'watch']) expect(codeFromHash(h), h).toBeNull();
  });
});

describe('QR codes (R6.7)', () => {
  it('hold the share link of a whole finale, and the link inside replays to the same score and ending', () => {
    expect(run.won).toBe(true);
    const link = shareLink(BASE, code);
    const read = readQr(link);
    expect(read).toBe(link);
    const replay = decodeShareCode(codeFromHash(new URL(read!).hash)!, episodeCodec);
    const r = runReplay(episodeRules(episodeFromRulesId(replay.rules)!), replay);
    expect(r.score).toBe(run.score);
    expect(r.state.report.ending).toBe('record');
  });

  it('stay a size a phone can read from a screen (version 20 or less)', () => {
    const n = qrMatrix(shareLink(BASE, code)).length;
    expect((n - 17) / 4).toBeLessThanOrEqual(20);
  });

  it('draw as an SVG with a quiet zone', () => {
    const svg = qrSvg('hello');
    const n = qrMatrix('hello').length;
    expect(svg).toContain(`viewBox="0 0 ${n + 8} ${n + 8}"`);
    expect(svg.startsWith('<svg')).toBe(true);
  });
});
