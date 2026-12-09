import { describe, expect, it } from 'vitest';
import { emptySave, parseSave } from '../src/save/save';
import { awardJp, crewFor, episodeJp, rankIn, setJob, setPick, sightingJp, toNextRank, unpicked } from '../src/save/crew';
import { crewCode } from '../src/sim/battle';

/** R42: job points per hero per job in the save, and the crew a fight is built from. */
describe('the crew in the save (R42)', () => {
  it('banks points earned with no job and gives them to the first job taken', () => {
    let save = awardJp(emptySave(), ['red', 'pink'], 70).save;
    expect(save.crew!.bank.red).toBe(70);
    save = setJob(save, 'red', 'brawler');
    expect(rankIn(save.crew, 'red', 'brawler')).toBe(1);
    expect(save.crew!.bank.red).toBeUndefined();
    expect(save.crew!.bank.pink).toBe(70);
  });

  it('keeps points per job, so changing job loses nothing (FF Tactics)', () => {
    let save = setJob(emptySave(), 'blue', 'gunner');
    save = awardJp(save, ['blue'], 100).save;
    save = setJob(save, 'blue', 'medic');
    save = awardJp(save, ['blue'], 30).save;
    expect(save.crew!.jp.blue).toEqual({ gunner: 100, medic: 30 });
    expect(toNextRank(save.crew, 'blue', 'gunner')).toBe(60);
  });

  it('reports each rank reached, and a pick needs the rank', () => {
    let save = setJob(emptySave(), 'green', 'guardian');
    const r = awardJp(save, ['green'], 170);
    expect(r.ranked.map((x) => x.rank)).toEqual([1, 2]);
    save = r.save;
    expect(unpicked(save).map((x) => x.rank)).toEqual([1, 2]);
    expect(setPick(save, 'green', 'guardian', 3, 1)).toBe(save);
    save = setPick(setPick(save, 'green', 'guardian', 1, 2), 'green', 'guardian', 2, 1);
    expect(unpicked(save)).toEqual([]);
    expect(crewFor(save)).toEqual({ green: { job: 'guardian', picks: [2, 1, 0] } });
  });

  it('builds a crew that stops at the first rank left unpicked', () => {
    let save = awardJp(setJob(emptySave(), 'yellow', 'gunner'), ['yellow'], 400).save;
    save = setPick(save, 'yellow', 'gunner', 2, 1);
    expect(crewFor(save).yellow!.picks).toEqual([0, 0, 0]);
    save = setPick(save, 'yellow', 'gunner', 1, 2);
    expect(crewFor(save).yellow!.picks).toEqual([2, 1, 0]);
    expect(crewCode(crewFor(save))).toHaveLength(10);
  });

  it('survives a save round trip and drops nonsense', () => {
    let save = awardJp(setJob(emptySave(), 'red', 'brawler'), ['red'], 200).save;
    save = setPick(save, 'red', 'brawler', 1, 1);
    expect(parseSave(JSON.stringify(save)).crew).toEqual(save.crew);
    const bad = parseSave(JSON.stringify({ ...save, crew: { job: { red: 'wizard' }, jp: { red: { brawler: -5 } }, picks: { red: { brawler: [9, 0, 0] } }, bank: {} } }));
    expect(bad.crew).toEqual({ job: {}, jp: {}, picks: {}, bank: {} });
  });

  it('pays 40 plus a tenth of the ratings for an episode, 15 plus a tenth for a sighting', () => {
    expect(episodeJp(250)).toBe(65);
    expect(sightingJp(42)).toBe(19);
  });
});
