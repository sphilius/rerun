import { describe, expect, it } from 'vitest';
import { EPISODES, EPISODE_VERSION, episodeRules, withAudience, type EpisodeDef } from '../src/sim/episode';
import { EPISODE_BOTS, runEpisodeBot } from '../src/bots/episodeBots';
import { episodeCodec } from '../src/save/episodeCodec';
import { encodeShareCode } from '../src/save/shareCode';
import { emptySave, recordRun, type SaveData } from '../src/save/save';
import { mixUses, reelFor, reelLine } from '../src/app/view/reel';

/** R6: The Rerun's reel, from the saved best runs of episodes 1 to 3. */
const finale = EPISODES['series-finale']!;
const codeOf = (ep: EpisodeDef, bot: number, seed: number) => {
  const run = runEpisodeBot(ep, EPISODE_BOTS[bot]!, seed);
  return { run, code: encodeShareCode({ rules: episodeRules(ep).id, version: EPISODE_VERSION, seed, inputs: run.inputs }, episodeCodec) };
};
const counted = (ep: EpisodeDef, bot: number, seed: number) => {
  const { run } = codeOf(ep, bot, seed);
  const rules = episodeRules(ep);
  let s = rules.init(seed);
  const uses = new Map<string, number>();
  for (const i of run.inputs) {
    s = rules.step(s, i);
    for (const e of s.battle?.events ?? []) if (e.e === 'mix') uses.set(e.mix, (uses.get(e.mix) ?? 0) + 1);
  }
  return uses;
};

describe("The Rerun's reel from your replays (R6)", () => {
  const pilot = codeOf(EPISODES.pilot!, 2, 4);
  const ep2 = codeOf(EPISODES['previously-on']!, 2, 5);
  const ep3 = codeOf(withAudience(EPISODES.cliffhanger!, 2), 2, 6);
  const save: SaveData = [
    ['pilot', pilot],
    ['previously-on', ep2],
    ['cliffhanger', ep3],
  ].reduce((s, [id, r]) => recordRun(s, id as string, (r as typeof pilot).run.score, (r as typeof pilot).code), emptySave());

  it('re-runs a share code and counts every mix it used', () => {
    expect(pilot.run.won).toBe(true);
    expect(Object.fromEntries(mixUses(pilot.code)!)).toEqual(Object.fromEntries(counted(EPISODES.pilot!, 2, 4)));
    expect(mixUses('NOT-A-CODE')).toBeNull();
  });

  it('puts the most used mixes of episodes 1 to 3 on the reel, at most five, ties in move-list order', () => {
    const view = reelFor(finale, save)!;
    expect(view.runs).toBe(3);
    const totals = new Map<string, number>();
    for (const m of [counted(EPISODES.pilot!, 2, 4), counted(EPISODES['previously-on']!, 2, 5), counted(withAudience(EPISODES.cliffhanger!, 2), 2, 6)]) {
      for (const [id, n] of m) totals.set(id, (totals.get(id) ?? 0) + n);
    }
    expect(view.uses.reduce((a, u) => a + u.uses, 0)).toBe([...totals.values()].reduce((a, b) => a + b, 0));
    for (let i = 1; i < view.uses.length; i++) expect(view.uses[i - 1]!.uses).toBeGreaterThanOrEqual(view.uses[i]!.uses);
    expect(view.reel).toEqual(view.uses.slice(0, 5).map((u) => u.id));
    expect(view.reel.length).toBeGreaterThan(0);
    expect(reelLine(view)).toContain(view.uses[0]!.name);
  });

  it('is the 2006 show\'s reel for a player who has watched none of them, and ignores codes it cannot replay', () => {
    const fresh = reelFor(finale, emptySave())!;
    expect(fresh.runs).toBe(0);
    expect(fresh.reel).toEqual(['violet', 'sunburst', 'seafoam']);
    expect(reelLine(fresh)).toContain('2006');
    const broken = recordRun(emptySave(), 'pilot', 10, 'ZZZZ-ZZZZ');
    expect(reelFor(finale, broken)!.runs).toBe(0);
  });

  it('is the same every time for the same save', () => {
    expect(reelFor(finale, save)).toEqual(reelFor(finale, save));
  });

  it('is only for an episode with The Rerun', () => {
    expect(reelFor(EPISODES.cliffhanger!, save)).toBeNull();
  });
});
