import { describe, expect, it } from 'vitest';
import { emptySave, noteLost, recordRun, type SaveData } from '../src/save/save';
import { cityModel, pinByKey } from '../src/app/view/cityMap';
import { SIGHTINGS, episodeRules } from '../src/sim/episode';
import { EPISODE_BOTS, runEpisodeBot } from '../src/bots/episodeBots';
import { SIGHTING_SCRIPTS, playableScript, SCRIPTS } from '../src/story';

const won = (save: SaveData, id: string, score: number, lost: number[] = []): SaveData => noteLost(recordRun(save, id, score, 'CODE'), id, lost);

/** R11.3: the City map's model and the sightings' scripts. */
describe('the City map (R11.3)', () => {
  it('shows every district, the episodes pinned where they happen, and nothing sighted before the Pilot is won', () => {
    const m = cityModel(emptySave());
    expect(m.districts).toHaveLength(6);
    expect(m.districts.flatMap((d) => d.episodes.map((e) => e.ep.id))).toEqual(['pilot', 'previously-on', 'the-notes', 'cliffhanger', 'terms-and-conditions', 'master-tape', 'finale-part-one', 'series-finale']);
    expect(m.sighted).toBe(0);
    expect(m.next).toBeNull();
    expect(m.districts.flatMap((d) => d.sightings).every((p) => p.state === 'unseen' && p.key === null)).toBe(true);
  });

  it("opens the week's sightings with number keys once its episode is won, and marks the answered ones", () => {
    const s = won(won(emptySave(), 'pilot', 180), SIGHTINGS[0]!.id, 25, [18 * 3]);
    const m = cityModel(s);
    expect(m.sighted).toBe(2);
    expect(m.cleared).toBe(1);
    expect(m.ratings).toBe(25);
    expect(m.next).toBe(SIGHTINGS[1]);
    expect(pinByKey(m, 1)).toMatchObject({ state: 'cleared', best: 25, lost: 1 });
    expect(pinByKey(m, 2)).toMatchObject({ state: 'open', best: null });
    expect(pinByKey(m, 3)).toBeUndefined();
    expect(m.districts.find((d) => d.def.id === 'backlot')!.episodes[0]!.best).toBe(180);
  });

  it('gives every sighting a script: a caption scene in its district, its one fight, and a caption as its people go home', () => {
    expect(Object.keys(SIGHTING_SCRIPTS).sort()).toEqual(SIGHTINGS.map((s) => s.id).sort());
    for (const s of SIGHTINGS) {
      const script = playableScript(s.id)!;
      expect(script.episode).toBe(s.id);
      expect(script.order.filter((o) => 'phase' in o)).toHaveLength(s.ep.phases.length);
      expect(script.scenes.map((sc) => sc.id)).toEqual(['sighted', 'home']);
      expect(script.order[script.order.length - 1]).toEqual({ scene: 'home' });
    }
    expect(playableScript('pilot')).toBe(SCRIPTS.pilot);
    for (const id of Object.keys(SIGHTING_SCRIPTS)) expect(SCRIPTS[id]).toBeUndefined();
  });

  it.each(SIGHTINGS.map((s) => [s.id, s] as const))("grades %s against the style bot's median ratings", (_id, s) => {
    const rules = episodeRules(s.ep);
    const scores = Array.from({ length: 60 }, (_, i) => runEpisodeBot(s.ep, EPISODE_BOTS[2]!, i + 1))
      .filter((r) => r.won)
      .map((r) => rules.score(r.state))
      .sort((a, b) => a - b);
    expect(s.par).toBe(scores[Math.floor(scores.length / 2)]);
  });
});
