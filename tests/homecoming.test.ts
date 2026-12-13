import { describe, expect, it } from 'vitest';
import { EPISODE_BOTS, runEpisodeBot } from '../src/bots/episodeBots';
import { EPISODES } from '../src/sim/episode';
import { GREYLINGS, emptySave, noteLost, parseSave, recordRun } from '../src/save/save';
import { seasonSummary } from '../src/app/view/season';
import { reportRows } from '../src/app/view/model';

/** R8.13: who comes home. Every Greyling's fate rides on the report card, the save and the season line. */
describe('who comes home (R8.13)', () => {
  it("puts the Greylings of an episode's won fights on its report card, met and destroyed", () => {
    const run = runEpisodeBot(EPISODES['previously-on']!, EPISODE_BOTS[2]!, 4);
    const g = run.state.report.greylings!;
    // R49: each Greyling is its own unit. R50: the episode's wave (the hospital ward) meets 111-114 and the recap fight 10-13.
    expect(g.met).toEqual([10, 11, 12, 13, 111, 112, 113, 114]);
    for (const id of g.lost) expect(g.met).toContain(id);
    expect(reportRows(run.state.report).find((r) => r[0] === 'Greylings')![1]).toMatch(/^8 met, \d destroyed/);
  });

  it('puts the Pilot\'s Greylings on its card too, now that the Pilot fights them (R49)', () => {
    const run = runEpisodeBot(EPISODES.pilot!, EPISODE_BOTS[2]!, 1);
    expect(run.state.report.greylings!.met).toEqual([0, 1, 2, 3, 4, 5]);
    expect(reportRows(run.state.report).some((r) => r[0] === 'Greylings')).toBe(true);
  });

  it('keeps each episode\'s destroyed Greylings in the save and counts the rest of the 213 as coming home', () => {
    let save = emptySave();
    expect(seasonSummary(save).comingHome).toBe(GREYLINGS);
    save = noteLost(recordRun(save, 'previously-on', 100, 'x'), 'previously-on', [3, 4]);
    save = noteLost(recordRun(save, 'cliffhanger', 100, 'y'), 'cliffhanger', [6, 4]);
    expect(seasonSummary(save).comingHome).toBe(GREYLINGS - 3);
    const back = parseSave(JSON.stringify({ ...save, episodes: { ...save.episodes, pilot: { bestScore: 1, bestCode: 'z', lost: [1, 1, -2, 999, 'q'] } } }));
    expect(back.episodes['previously-on']!.lost).toEqual([3, 4]);
    expect(back.episodes.pilot!.lost).toEqual([1]);
  });
});
