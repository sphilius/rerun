import { describe, expect, it } from 'vitest';
import { AUDIENCE_WIN_BONUS, FIGHTS, battleRules } from '../src/sim/battle';
import { EPISODES, audienceLevel, audienceOfRulesId, episodeRules, withAudience, type EpisodeDef } from '../src/sim/episode';
import { runEpisodeBot, EPISODE_BOTS } from '../src/bots/episodeBots';
import { runReplay } from '../src/sim/core';
import { emptySave, noteRatings, parseSave, recordRun } from '../src/save/save';
import { episodeCodec } from '../src/save/episodeCodec';
import { decodeShareCode, encodeShareCode } from '../src/save/shareCode';
import { episodeForSaved, progressOf } from '../src/app/resume';

/** R4.4: the ratings-feed dial. Last week's ratings set this week's audience; the level is built into the episode and its rules id. */
const dialled: EpisodeDef = { ...EPISODES.pilot!, id: 'dial-test', dial: true };

describe('the ratings-feed dial (R4.4)', () => {
  it('reads last week\'s ratings against its par', () => {
    expect(audienceLevel(undefined, 200)).toBe(1);
    expect([0, 119, 120, 179, 180, 239, 240, 999].map((r) => audienceLevel(r, 200))).toEqual([0, 0, 1, 1, 2, 2, 3, 3]);
  });

  it('leaves level 0, and any episode without the dial, as written', () => {
    expect(withAudience(dialled, 0)).toBe(dialled);
    expect(withAudience(EPISODES.pilot!, 3)).toBe(EPISODES.pilot);
    expect(episodeRules(withAudience(EPISODES.pilot!, 3)).id).toBe('ep-pilot');
  });

  it('makes every monster tougher, and names the level in the rules id', () => {
    const a2 = withAudience(dialled, 2);
    expect(episodeRules(a2).id).toBe('ep-dial-test-a2');
    expect(audienceOfRulesId('ep-dial-test-a2')).toBe(2);
    expect(audienceOfRulesId('ep-pilot')).toBe(0);
    const hp = (ep: EpisodeDef) => ep.phases.map((p) => (p.kind === 'battle' ? p.fight.monster.hp : p.giant.monster.hp));
    expect(hp(a2)).toEqual(hp(dialled).map((h) => h + Math.floor((h * 24) / 100)));
    expect(withAudience(dialled, 9).audience).toBe(3);
  });

  it('pays a bigger win bonus for a bigger audience', () => {
    const base = FIGHTS.duo!;
    const big = { ...base, audience: 2 };
    const win = (f: typeof base) => {
      const r = battleRules(f);
      let s = r.init(1);
      s.monster.hp = 1;
      s = r.step(s, { hero: 0, act: 'strike' });
      return s.events.find((e) => e.e === 'ratings' && e.why === 'win');
    };
    expect(win(base)).toMatchObject({ points: 5 });
    expect(win(big)).toMatchObject({ points: 5 + 2 * AUDIENCE_WIN_BONUS });
  });

  it('a share code of a dialled run replays only against the same audience', () => {
    const a3 = withAudience(dialled, 3);
    const run = runEpisodeBot(a3, EPISODE_BOTS[2]!, 5);
    const code = encodeShareCode({ rules: episodeRules(a3).id, version: episodeRules(a3).version, seed: 5, inputs: run.inputs }, episodeCodec);
    const back = decodeShareCode(code, episodeCodec);
    expect(runReplay(episodeRules(a3), back).score).toBe(run.score);
    expect(() => runReplay(episodeRules(dialled), back)).toThrow();
    const saved = progressOf(a3, 5, run.inputs.slice(0, 3), 2);
    expect(episodeRules(episodeForSaved(dialled, saved)).id).toBe('ep-dial-test-a3');
  });

  it('the save keeps the last won ratings even when the run is not the best', () => {
    let s = noteRatings(recordRun(emptySave(), 'pilot', 200, 'A'), 'pilot', 180);
    s = noteRatings(recordRun(s, 'pilot', 100, 'B'), 'pilot', 90);
    expect(s.episodes.pilot).toMatchObject({ bestScore: 200, bestCode: 'A', lastRatings: 90 });
    expect(parseSave(JSON.stringify(s)).episodes.pilot!.lastRatings).toBe(90);
    expect(noteRatings(emptySave(), 'pilot', 5)).toEqual(emptySave());
  });
});
