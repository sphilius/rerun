import { describe, expect, it } from 'vitest';
import { emptySave, parseSave, recordRun } from '../src/save/save';
import { PICKS_FINAL, awardJp, crewUnlocked, ironmanOpen, jobLocked, setIronman, setJob, setPick, setToured } from '../src/save/crew';
import { crewView, firstHero, firstPage, tourFor } from '../src/app/view/crewBoard';
import { crewHasNews } from '../src/app/crewRoom';

/** R46: the crew board (XCOM's armory) opens after the Pilot, walks the player through a job and a promotion, and keeps a confirmed skill. */
describe('the crew board (R46)', () => {
  const afterPilot = () => awardJp(recordRun(emptySave(), 'pilot', 120, 'CODE'), ['red', 'pink'], 65).save;

  it('stays shut until the Pilot is won, and has no news before then', () => {
    const before = awardJp(emptySave(), ['red', 'pink'], 65).save;
    expect(crewUnlocked(before)).toBe(false);
    expect(crewView(before).unlocked).toBe(false);
    expect(crewHasNews(before)).toBe(false);
    expect(crewUnlocked(afterPilot())).toBe(true);
    expect(crewHasNews(afterPilot())).toBe(true);
  });

  it('shows only the Rangers who have joined; the rest are locked slots with no name', () => {
    const v = crewView(afterPilot());
    expect(v.heroes.filter((h) => h.joined).map((h) => h.colour)).toEqual(['red', 'pink']);
    expect(v.waiting).toBe(2);
    expect(firstHero(v)).toBe('red');
    expect(firstPage(v.heroes[0]!)).toBe('job');
  });

  it('a first job takes the banked points, ranks up at once and flags a promotion', () => {
    const save = setJob(afterPilot(), 'red', 'brawler');
    const red = crewView(save).heroes[0]!;
    expect(red.rank).toBe(1);
    expect(red.rankTitle).toBe('Stand-in');
    expect(red.promotions).toBe(1);
    expect(firstPage(red)).toBe('promote');
    expect(red.tree[0]!.skills.map((s) => s.state)).toEqual(['open', 'open']);
    expect(red.tree[1]!.skills.map((s) => s.state)).toEqual(['locked', 'locked']);
  });

  it('a confirmed skill is final: the other one at that rank is passed and cannot be taken', () => {
    expect(PICKS_FINAL).toBe(true);
    let save = setPick(setJob(afterPilot(), 'red', 'brawler'), 'red', 'brawler', 1, 2);
    expect(setPick(save, 'red', 'brawler', 1, 1)).toBe(save);
    const red = crewView(save).heroes[0]!;
    expect(red.tree[0]!.skills.map((s) => s.state)).toEqual(['passed', 'kept']);
    expect(red.kept.map((s) => s.id)).toEqual(['flurry']);
    expect(red.promotions).toBe(0);
    // Switching job keeps the old picks with the old job.
    save = setJob(save, 'red', 'medic');
    save = setJob(save, 'red', 'brawler');
    expect(crewView(save).heroes[0]!.kept.map((s) => s.id)).toEqual(['flurry']);
  });

  it('walks the first Ranger through a job, a promotion and the kit, then is seen for good', () => {
    const save = afterPilot();
    const steps = tourFor(crewView(save), 'red');
    expect(steps.map((s) => s.id)).toEqual(['notes', 'points', 'job', 'promote', 'kit', 'done']);
    expect(steps.find((s) => s.id === 'job')!.waits).toBe('job');
    expect(steps.find((s) => s.id === 'promote')!.waits).toBe('pick');
    expect(steps[1]!.line).toContain('65');
    expect(steps.at(-1)!.line).toContain('Keisha');
    const seen = setToured(save);
    expect(crewView(seen).toured).toBe(true);
    expect(parseSave(JSON.stringify(seen)).crew!.toured).toBe(true);
    // Seen, with a job and a skill for each Ranger who joined: nothing to do.
    let done = seen;
    for (const c of ['red', 'pink'] as const) done = setPick(setJob(done, c, 'gunner'), c, 'gunner', 1, 1);
    expect(crewHasNews(done)).toBe(false);
  });
});

/** R46.5: Ironman (owner, 10 Dec): a Ranger's first job is permanent. */
describe('Ironman for the crew board (R46.5)', () => {
  const afterPilot = () => awardJp(recordRun(emptySave(), 'pilot', 120, 'CODE'), ['red', 'pink'], 65).save;

  it('is chosen before anyone has a job, and locks once one is taken', () => {
    let save = setIronman(afterPilot(), true);
    expect(crewView(save).ironman).toBe(true);
    expect(crewView(save).ironmanOpen).toBe(true);
    save = setJob(save, 'red', 'brawler');
    expect(ironmanOpen(save)).toBe(false);
    expect(setIronman(save, false)).toBe(save);
    expect(parseSave(JSON.stringify(save)).crew!.ironman).toBe(true);
  });

  it('keeps the first job for the season and refuses another or none', () => {
    let save = setJob(setIronman(afterPilot(), true), 'red', 'brawler');
    expect(jobLocked(save, 'red')).toBe(true);
    expect(setJob(save, 'red', 'medic')).toBe(save);
    expect(setJob(save, 'red', null)).toBe(save);
    expect(crewView(save).heroes[0]!.jobLocked).toBe(true);
    // Keisha has no job yet: she can still take any one, once.
    save = setJob(save, 'pink', 'gunner');
    expect(save.crew!.job.pink).toBe('gunner');
    expect(setJob(save, 'pink', 'guardian')).toBe(save);
  });

  it('leaves free switching alone when it is off, and the walkthrough says which', () => {
    let save = setJob(afterPilot(), 'red', 'brawler');
    save = setJob(save, 'red', 'medic');
    expect(save.crew!.job.red).toBe('medic');
    expect(ironmanOpen(save)).toBe(false);
    expect(tourFor(crewView(afterPilot()), 'red').find((s) => s.id === 'job')!.line).toContain('Ironman before you pick');
    expect(tourFor(crewView(setIronman(afterPilot(), true)), 'red').find((s) => s.id === 'job')!.line).toContain('for the season');
  });
});
