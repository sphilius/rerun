import { describe, expect, it } from 'vitest';
import { ASH, battleRules, type FightDef } from '../src/sim/battle';
import { EPISODES, ashOfRulesId, episodeFromRulesId, episodeRules, takesAsh, withAsh, withAudience, withCrew, withReel } from '../src/sim/episode';
import { EPISODE_BOTS, episodePlaytest, runEpisodeBot } from '../src/bots/episodeBots';
import { emptySave, noteLost, recordRun } from '../src/save/save';
import { finishedSoFar } from '../src/app/view/season';

/** R50 (owner, 12 Dec): the Greylings you finished come back in episodes 7 and 8 as Achrom's ash soldiers. */
describe("Achrom's ash soldiers (R50)", () => {
  const tape = EPISODES['master-tape']!;
  const firstFight = (ep: typeof tape): FightDef => ep.phases.flatMap((p) => (p.kind === 'battle' && p.fight.squads?.length ? [p.fight] : []))[0]!;

  it('come only to episodes 7 and 8, one for each Greyling finished, up to the cap', () => {
    expect(Object.values(EPISODES).filter(takesAsh).map((e) => e.id).sort()).toEqual(['master-tape', 'series-finale']);
    expect(withAsh(EPISODES.cliffhanger!, 3)).toBe(EPISODES.cliffhanger);
    expect(withAsh(tape, 0)).toBe(tape);
    expect(withAsh(tape, 3).ash).toBe(3);
    expect(withAsh(tape, 40).ash).toBe(ASH.max);
    expect(firstFight(withAsh(tape, 2)).ash).toBe(2);
    expect(withAsh(tape, 2).phases.filter((p) => p.kind === 'battle' && p.fight.ash).length).toBe(1);
  });

  it('are named last in the rules id, and the id builds the same episode back', () => {
    const plain = withAsh(withAudience(tape, 2), 4);
    expect(episodeRules(plain).id).toBe('ep-master-tape-a2-x4');
    expect(ashOfRulesId('ep-master-tape-a2-x4')).toBe(4);
    expect(episodeFromRulesId('ep-master-tape-a2-x4')).toEqual(plain);
    const crewed = withAsh(withCrew(withAudience(EPISODES['series-finale']!, 1), { red: { job: 'brawler', picks: [1, 2, 1] } }), 5);
    expect(episodeFromRulesId(episodeRules(crewed).id)).toEqual(crewed);
    expect(episodeFromRulesId('ep-cliffhanger-x2')).toBeNull();
    expect(episodeFromRulesId(episodeRules(withReel(EPISODES['finale-part-one']!, ['violet'])).id)).not.toBeNull();
    expect(episodeFromRulesId('ep-master-tape')).toEqual(tape);
  });

  it('stand on the board past the 213, harder to bring down', () => {
    const fight = firstFight(withAsh(tape, 3));
    const s = battleRules(fight).init(5);
    const ash = s.squads!.filter((q) => q.bodies[0]!.ash);
    expect(ash).toHaveLength(3);
    expect(ash.map((q) => q.unit)).toEqual([ASH.firstId, ASH.firstId + 1, ASH.firstId + 2]);
    expect(ash.every((q) => q.bodies[0]!.hp === ASH.hp)).toBe(true);
    expect(new Set(s.squads!.map((q) => q.tile)).size).toBe(s.squads!.length);
    expect(s.squads!.length).toBe(fight.squads!.length + 3);
  });

  it('never count toward who comes home, and the episode is still won', () => {
    const ep = withAsh(tape, ASH.max);
    for (const seed of [1, 2, 3]) {
      const run = runEpisodeBot(ep, EPISODE_BOTS[2]!, seed);
      expect(run.state.outcome).toBe('won');
      const g = run.state.report.greylings!;
      expect([...g.met, ...g.lost].every((id) => id < ASH.firstId)).toBe(true);
    }
    expect(episodePlaytest(ep, EPISODE_BOTS[2]!, 40).winRate).toBeGreaterThanOrEqual(0.9);
    expect(episodePlaytest(ep, EPISODE_BOTS[0]!, 40).winRate).toBeLessThanOrEqual(0.1);
  });

  it('are counted from what the season finished, each Greyling once', () => {
    let save = noteLost(recordRun(emptySave(), 'previously-on', 50, 'A'), 'previously-on', [10, 11, 12], [10, 11]);
    save = noteLost(recordRun(save, 'cliffhanger', 50, 'B'), 'cliffhanger', [20], [20]);
    expect(finishedSoFar(save)).toBe(3);
    expect(finishedSoFar(emptySave())).toBe(0);
  });
});
