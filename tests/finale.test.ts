import { describe, expect, it } from 'vitest';
import { runReplay } from '../src/sim/core';
import { RERUN } from '../src/sim/battle';
import {
  EPISODES,
  EPISODE_VERSION,
  audienceOfRulesId,
  cleanReel,
  episodeFromRulesId,
  episodeRules,
  reelOfRulesId,
  takesReel,
  withAudience,
  withReel,
  type EpisodeDef,
} from '../src/sim/episode';
import { EPISODE_BOTS, runEpisodeBot } from '../src/bots/episodeBots';
import { episodeCodec } from '../src/save/episodeCodec';
import { decodeShareCode, encodeShareCode } from '../src/save/shareCode';

/** R6: episode 4 in the sim, and one way to build any episode from the rules id its code carries. */
const finale = EPISODES['series-finale']!;
const rerunFight = (ep: EpisodeDef) => ep.phases.flatMap((p) => (p.kind === 'battle' && p.fight.monster.gimmick === 'rerun' ? [p.fight] : []))[0]!;

describe('episode 4, "Series Finale"', () => {
  it('is the wave, Loopwyrm with all five (Keisha at round 3), a Garage giant and Lord Achrom (R8.11), then the choice; on the dial', () => {
    expect(finale.phases.map((p) => (p.kind === 'battle' ? p.fight.id : `giant-${p.giant.id}`))).toEqual(['studio-wave', 'rerun', 'giant-series-finale', 'achrom']);
    expect(rerunFight(finale).heroes).toEqual(['red', 'blue', 'yellow', 'green', 'pink']);
    expect(rerunFight(finale).arrivals).toEqual({ pink: 3 });
    expect(finale.phases[2]!.kind === 'giant' && finale.phases[2]!.giant.garage).toBe(true);
    expect(finale.dial).toBe(true);
    expect(finale.choice).toEqual({ recordPct: 25 });
    expect(takesReel(finale)).toBe(true);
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
    expect(id).toBe('ep-series-finale-a2-rafj');
    expect(id.length).toBeLessThanOrEqual(32);
    expect(audienceOfRulesId(id)).toBe(2);
    expect(reelOfRulesId(id)).toEqual(['violet', 'teal', 'mint']);
    expect(episodeFromRulesId(id)).toEqual(ep);
    expect(episodeRules(withReel(finale, [])).id).toBe('ep-series-finale-r');
    expect(episodeFromRulesId('ep-series-finale-r')).toEqual(withReel(finale, []));
    expect(episodeRules(withAudience(withReel(finale, ['violet', 'sunburst', 'amber', 'lime', 'seafoam']), 3)).id.length).toBeLessThanOrEqual(32);
  });

  it('builds every earlier episode from its id as before', () => {
    expect(episodeFromRulesId('ep-pilot')).toBe(EPISODES.pilot);
    expect(episodeFromRulesId('ep-previously-on')).toBe(EPISODES['previously-on']);
    expect(episodeFromRulesId('ep-cliffhanger-a3')).toEqual(withAudience(EPISODES.cliffhanger!, 3));
    expect(episodeFromRulesId('ep-cliffhanger')).toBe(EPISODES.cliffhanger);
  });

  it('refuses an id it cannot build exactly: an unknown episode, a level on an episode without the dial, a reel without Loopwyrm, a repeated mix', () => {
    for (const bad of ['ep-season-two', 'battle-duo', 'ep-pilot-a2', 'ep-cliffhanger-ra', 'ep-series-finale-raa', 'ep-series-finale-a9', 'ep-', '']) {
      expect(episodeFromRulesId(bad), bad).toBeNull();
    }
  });

  it('a bot run of the finale replays from its share code alone, reel, ending and all', () => {
    const ep = withAudience(withReel(finale, ['lime', 'violet']), 1);
    const run = runEpisodeBot(ep, EPISODE_BOTS[2]!, 7);
    expect(run.won).toBe(true);
    expect(run.state.report.ending).toBe('record');
    const rules = episodeRules(ep);
    const code = encodeShareCode({ rules: rules.id, version: EPISODE_VERSION, seed: 7, inputs: run.inputs }, episodeCodec);
    const replay = decodeShareCode(code, episodeCodec);
    const built = episodeFromRulesId(replay.rules)!;
    const back = runReplay(episodeRules(built), replay);
    expect(back.score).toBe(run.score);
    expect(back.state.report.ending).toBe('record');
    expect(back.over).toBe(true);
  });

  it('a different reel is a different monster: the same inputs do not replay against it', () => {
    const a = withReel(finale, ['violet']);
    const b = withReel(finale, ['sunburst']);
    expect(episodeRules(a).id).not.toBe(episodeRules(b).id);
    const run = runEpisodeBot(a, EPISODE_BOTS[2]!, 3);
    expect(() => runReplay(episodeRules(b), { rules: episodeRules(a).id, version: EPISODE_VERSION, seed: 3, inputs: run.inputs })).toThrow();
  });
});
