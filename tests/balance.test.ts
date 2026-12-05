import { describe, expect, it } from 'vitest';
import { greedyBot, playtest, randomBot, runBot, styleBot, targetMinutes, type BotReport } from '../src/bots/bots';
import { runReplay } from '../src/sim/core';
import { FIGHTS, WAVES, battleRules } from '../src/sim/battle';
import { EPISODES, takesReel, withAudience, withReel } from '../src/sim/episode';
import { EPISODE_BOTS, episodePlaytest } from '../src/bots/episodeBots';
import { battleCodec } from '../src/save/battleCodec';
import { decodeShareCode, encodeShareCode } from '../src/save/shareCode';

/**
 * Balance budgets, checked by bots on every verify. These are R1's done-when:
 * a style win lasts about as long as the owner's length rule says (the Pilot's
 * two heroes about 2 minutes, each further hero +90 s on the 29 Nov guess; at
 * the owner's measured pace, R29, the same fights run a minute and a half and
 * +45 s; time model in src/bots/bots.ts), style scores clearly above safe play, and choices matter
 * (random play loses). Never loosen one to get green; retune the battle
 * instead (npm run bots shows the numbers).
 */
const SEEDS = 300;
const reports = new Map<string, Record<string, BotReport>>();
const report = (fight: string) => {
  let r = reports.get(fight);
  if (!r) {
    const def = FIGHTS[fight]!;
    r = Object.fromEntries([randomBot, greedyBot, styleBot].map((b) => [b.name, playtest(def, b, SEEDS)]));
    reports.set(fight, r);
  }
  return r;
};

describe.each(Object.keys(FIGHTS))('balance: %s', (fight) => {
  it('the style bot wins at least 85 % of fights', () => {
    expect(report(fight).style!.winRate).toBeGreaterThanOrEqual(0.85);
  });

  it('safe, efficient play still wins at least 80 % of fights', () => {
    expect(report(fight).greedy!.winRate).toBeGreaterThanOrEqual(0.8);
  });

  it('random legal play wins at most 10 %, so choices matter', () => {
    expect(report(fight).random!.winRate).toBeLessThanOrEqual(0.1);
  });

  it('style scores at least 1.5 times what safe play scores (medians)', () => {
    const r = report(fight);
    expect(r.style!.score.median).toBeGreaterThanOrEqual(1.5 * r.greedy!.score.median);
  });

  it('a style win is a real fight: at least 6 of the 10 rounds (median)', () => {
    const r = report(fight).style!;
    const rounds = Array.from({ length: SEEDS }, (_, i) => runBot(FIGHTS[fight]!, styleBot, i + 1)).filter((x) => x.won);
    const median = [...rounds.map((x) => x.rounds)].sort((a, b) => a - b)[rounds.length >> 1]!;
    expect(r.winRate).toBeGreaterThan(0);
    expect(median).toBeGreaterThanOrEqual(6);
    expect(median).toBeLessThanOrEqual(FIGHTS[fight]!.maxRounds);
  });

  it('a style win lasts within 25 % of the target length (the owner\'s rule at the measured pace: 1.5 min for two heroes, +45 s per hero)', () => {
    const m = report(fight).style!.winMinutes.median;
    const target = targetMinutes(FIGHTS[fight]!);
    expect(m).toBeGreaterThanOrEqual(0.75 * target);
    expect(m).toBeLessThanOrEqual(1.25 * target);
  });

  it('style scores spread out, so play changes the result', () => {
    const s = report(fight).style!.score;
    expect(s.p75).toBeGreaterThan(s.p25);
  });
});

describe.each(Object.keys(WAVES))('wave: %s', (id) => {
  const wave = WAVES[id]!;
  const r = Object.fromEntries([randomBot, greedyBot, styleBot].map((b) => [b.name, playtest(wave, b, SEEDS)]));

  it('greedy and style bots win at least 95 %, so the lesson is not a wall', () => {
    expect(r.greedy!.winRate).toBeGreaterThanOrEqual(0.95);
    expect(r.style!.winRate).toBeGreaterThanOrEqual(0.95);
  });

  it('bots win in 2 to 3 rounds (owner, 29 Nov: enough repetition to learn)', () => {
    for (const bot of ['greedy', 'style']) {
      expect(r[bot]!.rounds.median).toBeGreaterThanOrEqual(2);
      expect(r[bot]!.rounds.median).toBeLessThanOrEqual(3);
    }
  });
});

describe('the done-when of R1', () => {
  it('in the Pilot, stylish play scores at least 2 times safe play (owner, 29 Nov: safe play earns clearly less)', () => {
    const r = report('pilot');
    expect(r.style!.score.median).toBeGreaterThanOrEqual(2 * r.greedy!.score.median);
  });

  it('a bot wins the Pilot in about a minute and a half at the owner\'s measured pace (the base of the length rule)', () => {
    const m = report('pilot').style!.winMinutes.median;
    expect(m).toBeGreaterThanOrEqual(1.3);
    expect(m).toBeLessThanOrEqual(1.7);
  });

  it('a won bot fight round-trips through a share code and replays to the same hash and score', () => {
    const fight = FIGHTS.duo!;
    const rules = battleRules(fight);
    const seed = Array.from({ length: 20 }, (_, i) => i + 1).find((s) => runBot(fight, styleBot, s).won)!;
    const run = runBot(fight, styleBot, seed);
    const replay = { rules: rules.id, version: rules.version, seed, inputs: run.inputs };
    const back = decodeShareCode(encodeShareCode(replay, battleCodec), battleCodec);
    const a = runReplay(rules, replay);
    const b = runReplay(rules, back);
    expect(a.state.outcome).toBe('won');
    expect(b.hash).toBe(a.hash);
    expect(b.score).toBe(run.score);
    expect(b.score).toBeGreaterThan(0);
  });
});

describe('the whole Pilot episode (wave, fight, giant fight, retakes)', () => {
  const ep = EPISODES.pilot!;
  const r = Object.fromEntries(EPISODE_BOTS.map((b) => [b.name, episodePlaytest(ep, b, 200)]));

  it('style and safe play finish the episode, random play does not', () => {
    expect(r.style!.winRate).toBeGreaterThanOrEqual(0.9);
    expect(r.greedy!.winRate).toBeGreaterThanOrEqual(0.8);
    expect(r.random!.winRate).toBeLessThanOrEqual(0.1);
  });

  it('stylish play scores at least 2 times safe play over the episode', () => {
    expect(r.style!.score.median).toBeGreaterThanOrEqual(2 * r.greedy!.score.median);
  });

  it('every phase of a won episode takes some play time (minutes per beat for R3 to compare)', () => {
    expect(r.style!.phaseMinutes).toHaveLength(ep.phases.length);
    for (const m of r.style!.phaseMinutes) expect(m).toBeGreaterThan(0);
  });
});

/**
 * R4: every later episode meets the Pilot's whole-episode budgets, at the audience level it is played at (all four for an episode with the dial).
 * R6: an episode with Loopwyrm meets them with an empty reel, the 2006 show's reel and a long one, since every player brings their own.
 */
const REELS: Record<string, string[] | null> = { 'as written': null, empty: [], long: ['violet', 'sunburst', 'amber', 'lime', 'seafoam'] };
describe.each(Object.keys(EPISODES).filter((id) => id !== 'pilot'))('the whole episode: %s', (id) => {
  const written = EPISODES[id]!;
  const levels = written.dial ? [0, 1, 2, 3] : [0];
  const reels = takesReel(written) ? Object.keys(REELS) : ['as written'];
  describe.each(reels.flatMap((reel) => levels.map((level) => [reel, level] as const)))('reel %s, audience level %i', (reel, level) => {
    const base = REELS[reel] === null ? written : withReel(written, REELS[reel]!);
    const ep = withAudience(base, level);
    const r = Object.fromEntries(EPISODE_BOTS.map((b) => [b.name, episodePlaytest(ep, b, 200)]));

    it('style and safe play finish the episode, random play does not', () => {
      expect(r.style!.winRate).toBeGreaterThanOrEqual(0.9);
      expect(r.greedy!.winRate).toBeGreaterThanOrEqual(0.8);
      expect(r.random!.winRate).toBeLessThanOrEqual(0.1);
    });

    it('stylish play scores at least 2 times safe play over the episode', () => {
      expect(r.style!.score.median).toBeGreaterThanOrEqual(2 * r.greedy!.score.median);
    });

    it('every phase of a won episode takes some play time', () => {
      expect(r.style!.phaseMinutes).toHaveLength(ep.phases.length);
      for (const m of r.style!.phaseMinutes) expect(m).toBeGreaterThan(0);
    });
  });
});
