import { describe, expect, it } from 'vitest';
import jsQR from 'jsqr';
import { EPISODES, EPISODE_VERSION, episodeRules, withAudience, withReel, type EpisodeDef } from '../src/sim/episode';
import { EPISODE_BOTS, runEpisodeBot } from '../src/bots/episodeBots';
import { episodeCodec } from '../src/save/episodeCodec';
import { decodeShareCode, encodeShareCode } from '../src/save/shareCode';
import { runReplay } from '../src/sim/core';
import { hashState } from '../src/sim/hash';
import { codeFromHash, shareLink } from '../src/director/link';
import { qrMatrix } from '../src/director/qr';
import { checkCode } from '../src/director/room';
import { SEASON } from '../src/story/season';

/**
 * R6.9, the batch's done-when: the season is full, and every run of it goes
 * through a share code, a share link and a QR code and replays in the
 * Director's Room to the same final state, score and ending. A changed
 * character is refused, never replayed as some other run.
 */
const BASE = 'https://play.example.test/rerun/';

const readQr = (text: string): string | null => {
  const m = qrMatrix(text);
  const scale = 3;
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

const REELS: Record<string, string[]> = {
  'as written': [],
  empty: [],
  one: ['violet'],
  long: ['violet', 'teal', 'lime', 'sunburst', 'seafoam'],
};

/** Every episode of the season at every audience it can draw, and the finale with several reels. */
const variants: { name: string; ep: EpisodeDef }[] = SEASON.flatMap((s) => {
  const base = EPISODES[s.id]!;
  const levels = base.dial ? [0, 1, 2, 3] : [0];
  return levels.flatMap((level) => {
    const ep = base.dial ? withAudience(base, level) : base;
    if (s.id !== 'finale-part-one') return [{ name: `${s.id} audience ${level}`, ep }];
    return Object.entries(REELS).map(([reel, letters]) => ({ name: `${s.id} audience ${level} reel ${reel}`, ep: reel === 'as written' ? ep : withReel(ep, letters) }));
  });
});

describe('the season is full (R6.9)', () => {
  // R12 changed this test on purpose: the finale is two episodes, Loopwyrm in the first and the choice in the second.
  // R50 (owner, 12 Dec): eight episodes; Loopwyrm's episode is now episode 5, "Rerun", the midpoint.
  it('airs eight episodes: Loopwyrm at the midpoint, the choice last', () => {
    expect(SEASON.map((s) => s.id)).toEqual(['pilot', 'previously-on', 'cliffhanger', 'terms-and-conditions', 'finale-part-one', 'the-notes', 'master-tape', 'series-finale']);
    expect(SEASON.every((s) => EPISODES[s.id])).toBe(true);
    expect(EPISODES['series-finale']!.choice).toBeTruthy();
    expect(EPISODES['finale-part-one']!.phases.some((p) => p.kind === 'battle' && p.fight.reel)).toBe(true);
  });
});

describe('every code replays to the same run (R6.9)', () => {
  for (const { name, ep } of variants) {
    it(name, () => {
      for (const bot of EPISODE_BOTS) {
        for (const seed of [1, 2]) {
          const run = runEpisodeBot(ep, bot, seed);
          const code = encodeShareCode({ rules: episodeRules(ep).id, version: EPISODE_VERSION, seed, inputs: run.inputs }, episodeCodec);
          const link = shareLink(BASE, code);
          const fromQr = readQr(link);
          expect(fromQr, `${bot.name} ${seed}: QR`).toBe(link);
          expect((qrMatrix(link).length - 17) / 4, 'QR version').toBeLessThanOrEqual(20);
          for (const text of [code, link, codeFromHash(new URL(fromQr!).hash)!]) {
            const r = checkCode(text.includes('#') ? codeFromHash(text.slice(text.indexOf('#')))! : text);
            if (!run.state.outcome) {
              expect(r.ok, `${bot.name} ${seed}`).toBe(false);
              continue;
            }
            expect(r.ok, `${bot.name} ${seed}: ${r.ok ? '' : r.message}`).toBe(true);
            if (!r.ok) continue;
            expect(r.won).toBe(run.won);
            expect(r.score).toBe(run.score);
            expect(r.ending ?? undefined).toBe(run.state.report.ending);
            expect(r.report).toEqual(run.state.report);
            const again = runReplay(episodeRules(r.episode), decodeShareCode(r.code, episodeCodec));
            expect(again.hash).toBe(hashState(run.state));
          }
        }
      }
    });
  }
});

describe('a changed code is refused (R6.9)', () => {
  it('for every character of a finale code changed to any other', () => {
    const ep = withReel(withAudience(EPISODES['finale-part-one']!, 2), REELS.long!);
    const run = runEpisodeBot(ep, EPISODE_BOTS[2]!, 7);
    const code = encodeShareCode({ rules: episodeRules(ep).id, version: EPISODE_VERSION, seed: 7, inputs: run.inputs }, episodeCodec);
    const plain = code.replace(/-/g, '');
    const alphabet = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
    let tried = 0;
    for (let i = 0; i < plain.length; i++) {
      for (const ch of alphabet) {
        if (ch === plain[i]) continue;
        const r = checkCode(plain.slice(0, i) + ch + plain.slice(i + 1));
        expect(r.ok, `position ${i} to ${ch}`).toBe(false);
        tried++;
      }
    }
    expect(tried).toBe(plain.length * 31);
  });
});
