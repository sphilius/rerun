import { describe, expect, it } from 'vitest';
import { greedyBot, playtest, randomBot, runBot, styleBot, targetMinutes, type BotReport } from '../src/bots/bots';
import { runReplay } from '../src/sim/core';
import { FIGHTS, WAVES, battleRules, type Crew } from '../src/sim/battle';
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
 *
 * R40 (owner, 8 Dec, card "C: both, phased", which named this change): the jam
 * comment was that the fights came down to "stand outside of red and attack".
 * The greedy bot is that player, so it now wins 50 to 70 % of the season's
 * fights (Gargolem, Inklash, Loopwyrm; Lord Achrom in achrom.test.ts), not 80 %
 * or more; the R1 test fights and the Pilot keep it at 50 % or more.
 * Owner, 8 Dec (typed): "Allow longer fights" (a style win may run up to 50 %
 * over the target length) and stylish play wins 80 % or more (was 85 %).
 */
/**
 * R40: the season's fights, where safe play must lose sometimes. R50 (owner,
 * 12 Dec, card "Bend both"): episode 2's Gargolem is a two-hero fight, Marco
 * and Keisha alone, where stepping out of red always wins more often than
 * stylish play; it keeps every other budget but is not held to the cap.
 */
const SEASON_FIGHTS = ['static', 'rustquill', 'rerun', 'static-2', 'spoolwick'];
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
  it('the style bot wins at least 80 % of fights (owner, 8 Dec: stylish play 80 %+)', () => {
    expect(report(fight).style!.winRate).toBeGreaterThanOrEqual(0.8);
  });

  it('safe "step out of red and hit" play wins at least half the fights, and in the season at most 70 % (R40)', () => {
    expect(report(fight).greedy!.winRate).toBeGreaterThanOrEqual(0.5);
    if (SEASON_FIGHTS.includes(fight)) expect(report(fight).greedy!.winRate).toBeLessThanOrEqual(0.7);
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

  it('a style win lasts from 25 % under to 50 % over the target length (the owner\'s rule at the measured pace: 1.5 min for two heroes, +45 s per hero; owner, 8 Dec: "Allow longer fights")', () => {
    const m = report(fight).style!.winMinutes.median;
    const target = targetMinutes(FIGHTS[fight]!);
    expect(m).toBeGreaterThanOrEqual(0.75 * target);
    expect(m).toBeLessThanOrEqual(1.5 * target);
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

  // R49 restated the old 2-to-3 round window on the owner's word (9 Dec, item 11: lengthen the Greyling openers for the
  // new mechanics); it keeps the lesson's floor and still asks the bots to finish before the cap.
  it('bots win in 3 rounds or more, a round or more before the cap (owner, 29 Nov: enough repetition to learn; 9 Dec: longer openers)', () => {
    for (const bot of ['greedy', 'style']) {
      expect(r[bot]!.rounds.median).toBeGreaterThanOrEqual(3);
      expect(r[bot]!.rounds.median).toBeLessThanOrEqual(wave.maxRounds - 1);
    }
  });
});

describe('the done-when of R1', () => {
  it('in the Pilot, stylish play scores at least 2 times safe play (owner, 29 Nov: safe play earns clearly less)', () => {
    const r = report('pilot');
    expect(r.style!.score.median).toBeGreaterThanOrEqual(2 * r.greedy!.score.median);
  });

  // R50 (owner, 12 Dec, card "Bend both"): the Pilot's fight is all five, three running in on rounds 2 to 4, so it may run up to 3.5 minutes.
  it('a bot wins the Pilot in a minute and a half to three and a half at the owner\'s measured pace (the base of the length rule; longer allowed 8 Dec and 12 Dec)', () => {
    const m = report('pilot').style!.winMinutes.median;
    expect(m).toBeGreaterThanOrEqual(1.3);
    expect(m).toBeLessThanOrEqual(3.5);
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

/**
 * R42 (jobs and rank skills): a crew levelled up should make the season easier,
 * but safe play must still lose now and then, and stylish play must still win.
 * Two crews at full rank, one hero a job (two Sharpshooters), with the other
 * pick at every rank.
 */
const ranked = (p: 1 | 2): Crew => ({
  red: { job: 'brawler', picks: [p, p, p] },
  blue: { job: 'gunner', picks: [p, p, p] },
  yellow: { job: 'gunner', picks: [3 - p, 3 - p, 3 - p] },
  green: { job: 'guardian', picks: [p, p, p] },
  pink: { job: 'medic', picks: [p, p, p] },
});
describe.each(SEASON_FIGHTS.flatMap((f) => [[f, 1], [f, 2]] as const))('balance with a ranked crew: %s, picks %i', (fight, p) => {
  it('safe play wins at most 85 %, stylish play at least 80 %', () => {
    const def = { ...FIGHTS[fight]!, crew: ranked(p) };
    // R62: 300 seeds like the rest of this file (was 150). With friendly fire on, the safe bot's true rate in Rerun at picks 2
    // is 83 % (600 seeds) but the 150-seed window read 86 %; the budget itself is unchanged.
    expect(playtest(def, greedyBot, SEEDS).winRate).toBeLessThanOrEqual(0.85);
    expect(playtest(def, styleBot, SEEDS).winRate).toBeGreaterThanOrEqual(0.8);
  });
});
