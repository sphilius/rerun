import { describe, expect, it } from 'vitest';
import { EPISODES, NOTE_BONUS, emptyReport, noteBonus } from '../src/sim/episode';
import { EPISODE_BOTS, runEpisodeBot } from '../src/bots/episodeBots';
import { emptySave, noteLost, parseSave, recordRun } from '../src/save/save';
import { seasonSummary } from '../src/app/view/season';
import { reportRows } from '../src/app/view/model';
import { NOTES_KEPT_MANY, SCRIPTS, SEASON, forSeason, type Scene } from '../src/story';

/** R50 (owner, 12 Dec): Royce's notes, and the finale's count of who comes home. */
describe("Royce's notes (R50)", () => {
  it('ask for finishes in episodes 2 to 5 only', () => {
    expect(SEASON.map((e) => EPISODES[e.id]!.note ?? 0)).toEqual([0, 1, 1, 2, 2, 0, 0, 0]);
  });

  it('pay the bonus only when as many were finished as the note asked', () => {
    const ep = EPISODES['terms-and-conditions']!;
    const r = emptyReport();
    expect(noteBonus(ep, r)).toBe(0);
    r.greylings = { met: [1, 2, 3], lost: [1, 2], finished: [1] };
    expect(noteBonus(ep, r)).toBe(0);
    r.greylings.finished = [1, 2];
    expect(noteBonus(ep, r)).toBe(NOTE_BONUS);
    expect(noteBonus(EPISODES.pilot!, r)).toBe(0);
  });

  it('count it into the ratings of a won episode, the same way every time', () => {
    const ep = EPISODES['previously-on']!;
    for (const bot of EPISODE_BOTS)
      for (const seed of [1, 2, 3]) {
        const run = runEpisodeBot(ep, bot, seed);
        const g = run.state.report.greylings;
        for (const id of g?.finished ?? []) expect(g!.lost).toContain(id);
        const kept = run.state.outcome === 'won' && (g?.finished?.length ?? 0) >= ep.note!;
        expect(run.state.report.noteBonus ?? 0).toBe(kept ? NOTE_BONUS : 0);
      }
  });

  it('show on the end card when the episode has one', () => {
    const r = { ...emptyReport(), greylings: { met: [4, 5], lost: [4], finished: [4] }, noteBonus: NOTE_BONUS };
    expect(reportRows(r, 1).find((x) => x[0] === "Royce's note")![1]).toBe(`Finish 1 on camera. You finished 1: kept, +${NOTE_BONUS} ratings`);
    expect(reportRows({ ...r, noteBonus: undefined }, 2).find((x) => x[0] === "Royce's note")![1]).toBe('Finish 2 on camera. You finished 1: not kept');
    expect(reportRows(r).some((x) => x[0] === "Royce's note")).toBe(false);
  });

  it('are counted across the season from what each episode finished, kept in the save', () => {
    let save = recordRun(emptySave(), 'previously-on', 100, 'A');
    save = noteLost(save, 'previously-on', [10, 11], [11, 99]);
    expect(save.episodes['previously-on']!.finished).toEqual([11]);
    expect(seasonSummary(save).notesKept).toBe(1);
    save = noteLost(recordRun(save, 'terms-and-conditions', 100, 'B'), 'terms-and-conditions', [120], [120]);
    expect(seasonSummary(save).notesKept).toBe(1);
    const back = parseSave(JSON.stringify({ ...save, episodes: { ...save.episodes, cliffhanger: { bestScore: 1, bestCode: 'z', lost: [3], finished: [3, 4, 'x'] } } }));
    expect(back.episodes.cliffhanger!.finished).toEqual([3]);
    expect(back.episodes['previously-on']!.finished).toEqual([11]);
    expect(seasonSummary(back).notesKept).toBe(2);
    expect(parseSave(JSON.stringify(emptySave())).episodes).toEqual({});
  });
});

describe('the season in the scenes (R50)', () => {
  const scene: Scene = {
    id: 's',
    beat: 1,
    art: 'x',
    lines: [
      { who: 'dex', text: 'Always.' },
      { who: 'priya', text: 'Kept.', notes: 'kept' },
      { who: 'priya', text: 'Ignored.', notes: 'ignored' },
      { who: 'caption', text: '{home} of the 213 make it home.' },
    ],
  };

  it('plays the kept lines when most notes were kept, else the ignored ones, and fills in who comes home', () => {
    expect(forSeason(scene, { notesKept: NOTES_KEPT_MANY, comingHome: 180 }).lines.map((l) => l.text)).toEqual(['Always.', 'Kept.', '180 of the 213 make it home.']);
    expect(forSeason(scene, { notesKept: NOTES_KEPT_MANY - 1, comingHome: 213 }).lines.map((l) => l.text)).toEqual(['Always.', 'Ignored.', '213 of the 213 make it home.']);
  });

  it('gives episodes 6 and 7 a kept and an ignored line in the same scene, and the finale its count', () => {
    for (const id of ['the-notes', 'master-tape']) {
      const both = SCRIPTS[id]!.scenes.filter((s) => s.lines.some((l) => l.notes === 'kept') && s.lines.some((l) => l.notes === 'ignored'));
      expect(both.length, id).toBeGreaterThan(0);
    }
    const marked = Object.values(SCRIPTS).flatMap((s) => s.scenes.flatMap((sc) => sc.lines.filter((l) => l.notes)));
    expect(marked.every((l) => l.who !== 'caption')).toBe(true);
    const home = SCRIPTS['series-finale']!.scenes.flatMap((s) => s.lines).filter((l) => l.text.includes('{home}'));
    expect(home).toHaveLength(1);
    expect(home[0]!.who).toBe('caption');
  });
});
