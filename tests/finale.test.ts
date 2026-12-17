import { describe, expect, it } from 'vitest';
import { runReplay } from '../src/sim/core';
import { RERUN } from '../src/sim/battle';
import { EPISODES, EPISODE_VERSION, audienceOfRulesId, cleanReel, episodeFromRulesId, episodeRules, reelOfRulesId, takesReel, withAudience, withReel, type EpisodeDef } from '../src/sim/episode';
import { EPISODE_BOTS, runEpisodeBot } from '../src/bots/episodeBots';
import { episodeCodec } from '../src/save/episodeCodec';
import { decodeShareCode, encodeShareCode } from '../src/save/shareCode';

/** R6: the finale in the sim, and one way to build any episode from the rules id its code carries. R12 splits it in two: Loopwyrm and its reel in part 1, Achrom and the choice in part 2. */
const finale = EPISODES['finale-part-one']!;
const partTwo = EPISODES['series-finale']!;
const rerunFight = (ep: EpisodeDef) => ep.phases.flatMap((p) => (p.kind === 'battle' && p.fight.monster.gimmick === 'rerun' ? [p.fight] : []))[0]!;

describe('the finale, in two parts (R6, split in R12)', () => {
  // R50 (owner, 12 Dec): Keisha is already on the team by episode 5, so all five start.
  it('part 1 is Loopwyrm with all five from the start and a Garage giant; part 2 the Greylings, Lord Achrom (R8.11) and the choice; both on the dial', () => {
    expect(finale.phases.map((p) => (p.kind === 'battle' ? p.fight.id : `giant-${p.giant.id}`))).toEqual(['rerun', 'giant-series-finale']);
    expect(partTwo.phases.map((p) => (p.kind === 'battle' ? p.fight.id : `giant-${p.giant.id}`))).toEqual(['mast-wave', 'achrom']);
    expect(rerunFight(finale).heroes).toEqual(['red', 'blue', 'yellow', 'green', 'pink']);
    expect(rerunFight(finale).arrivals).toBeUndefined();
    expect(finale.phases[1]!.kind === 'giant' && finale.phases[1]!.giant.garage).toBe(true);
    expect(finale.dial).toBe(true);
    expect(partTwo.dial).toBe(true);
    expect(finale.choice).toBeUndefined();
    expect(partTwo.choice).toEqual({ recordPct: 25 });
    expect(takesReel(finale)).toBe(true);
    expect(takesReel(partTwo)).toBe(false);
    expect(takesReel(EPISODES.cliffhanger!)).toBe(false);
  });

  it('builds Loopwyrm on a reel, cleaned: known mixes, each once, at most five', () => {
    expect(cleanReel(['violet', 'nope', 'violet', 'sunburst', 'amber', 'lime', 'seafoam', 'teal'])).toEqual(['violet', 'sunburst', 'amber', 'lime', 'seafoam']);
    expect(cleanReel([]).length).toBe(0);
    const ep = withReel(finale, ['teal', 'violet']);
    expect(ep.reel).toEqual(['teal', 'violet']);
    expect(rerunFight(ep).reel).toEqual(['teal', 'violet']);
    expect(withReel(EPISODES.pilot!, ['violet'])).toBe(EPISODES.pilot);
    expect(RERUN.reelMax).toBe(5);
  });

  it('names its audience and reel in the rules id, and the id builds the same episode back', () => {
    const ep = withAudience(withReel(finale, ['violet', 'teal', 'mint']), 2);
    const id = episodeRules(ep).id;
    expect(id).toBe('ep-finale-part-one-a2-rafj');
    expect(id.length).toBeLessThanOrEqual(32);
    expect(audienceOfRulesId(id)).toBe(2);
    expect(reelOfRulesId(id)).toEqual(['violet', 'teal', 'mint']);
    expect(episodeFromRulesId(id)).toEqual(ep);
    expect(episodeRules(withReel(finale, [])).id).toBe('ep-finale-part-one-r');
    expect(episodeFromRulesId('ep-finale-part-one-r')).toEqual(withReel(finale, []));
    expect(episodeRules(withAudience(withReel(finale, ['violet', 'sunburst', 'amber', 'lime', 'seafoam']), 3)).id.length).toBeLessThanOrEqual(32);
  });

  it('builds every earlier episode from its id as before', () => {
    expect(episodeFromRulesId('ep-pilot')).toBe(EPISODES.pilot);
    expect(episodeFromRulesId('ep-previously-on')).toBe(EPISODES['previously-on']);
    expect(episodeFromRulesId('ep-cliffhanger-a3')).toEqual(withAudience(EPISODES.cliffhanger!, 3));
    expect(episodeFromRulesId('ep-cliffhanger')).toBe(EPISODES.cliffhanger);
  });

  it('refuses an id it cannot build exactly: an unknown episode, a level on an episode without the dial, a reel without Loopwyrm, a repeated mix', () => {
    for (const bad of ['ep-season-two', 'battle-duo', 'ep-pilot-a2', 'ep-cliffhanger-ra', 'ep-finale-part-one-raa', 'ep-finale-part-one-a9', 'ep-series-finale-ra', 'ep-', '']) {
      expect(episodeFromRulesId(bad), bad).toBeNull();
    }
  });

  it('a bot run of each part replays from its share code alone, reel, ending and all', () => {
    for (const ep of [withAudience(withReel(finale, ['lime', 'violet']), 1), withAudience(partTwo, 1)]) {
      const run = runEpisodeBot(ep, EPISODE_BOTS[2]!, 7);
      expect(run.won).toBe(true);
      expect(run.state.report.ending).toBe(ep.choice ? 'record' : undefined);
      const rules = episodeRules(ep);
      const code = encodeShareCode({ rules: rules.id, version: EPISODE_VERSION, seed: 7, inputs: run.inputs }, episodeCodec);
      const replay = decodeShareCode(code, episodeCodec);
      const built = episodeFromRulesId(replay.rules)!;
      const back = runReplay(episodeRules(built), replay);
      expect(back.score).toBe(run.score);
      expect(back.state.report.ending).toBe(run.state.report.ending);
      expect(back.over).toBe(true);
    }
  });

  it('a different reel is a different monster: the same inputs do not replay against it', () => {
    const a = withReel(finale, ['violet']);
    const b = withReel(finale, ['sunburst']);
    expect(episodeRules(a).id).not.toBe(episodeRules(b).id);
    const run = runEpisodeBot(a, EPISODE_BOTS[2]!, 3);
    expect(() => runReplay(episodeRules(b), { rules: episodeRules(a).id, version: EPISODE_VERSION, seed: 3, inputs: run.inputs })).toThrow();
  });
});
