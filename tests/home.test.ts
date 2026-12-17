import { describe, expect, it } from 'vitest';
import { emptySave, recordRun } from '../src/save/save';
import { homeModel } from '../src/app/view/home';
import { SEASON, hasAired } from '../src/story';

describe('the Evermore home screen model', () => {
  // R4 changed this test on purpose: episode 2 has aired, so its tile is new and has chapters.
  // R6 changed it again on purpose: episode 4 has aired, so every tile is new and has chapters.
  // R12 changed it again on purpose: the finale is two episodes, Loopwyrm's reel on the first.
  it('a fresh save features the Pilot with Play and lists all eight episodes, the aired ones new', () => {
    const m = homeModel(emptySave());
    expect(m.feature.verb).toBe('Play');
    expect(m.feature.tile.ep.id).toBe('pilot');
    expect(m.tiles.map((t) => t.state)).toEqual(m.tiles.map((t) => (hasAired(t.ep.id) ? 'new' : 'unaired')));
    expect(m.tiles.map((t) => t.state)).toEqual(['new', 'new', 'new', 'new', 'new', 'new', 'new', 'new']);
    expect(m.continuing).toBeNull();
    for (const t of m.tiles) expect(t.chapters.length).toBeGreaterThan(0);
    // R50: Loopwyrm's episode, the one with a reel, is episode 5 of 8.
    expect(m.tiles[4]!.reel?.runs).toBe(0);
    expect(m.tiles.slice(0, 4).every((t) => t.reel === null)).toBe(true);
    expect(m.tiles.slice(5).every((t) => t.reel === null)).toBe(true);
  });

  // R4 changed this test on purpose: after the Pilot the banner moves on to episode 2; "Play again" waits until every aired episode is watched.
  it('a watched Pilot shows its best score and the banner moves on to the next aired episode', () => {
    const m = homeModel(recordRun(emptySave(), 'pilot', 150, 'CODE'));
    expect(m.tiles[0]!.state).toBe('watched');
    expect(m.tiles[0]!.best).toBe(150);
    expect(m.feature.verb).toBe('Play');
    expect(m.feature.tile.ep.id).toBe('previously-on');
  });

  it('with every aired episode watched, the banner offers the Pilot again', () => {
    const save = SEASON.filter((e) => hasAired(e.id)).reduce((s, e) => recordRun(s, e.id, 100, 'C'), emptySave());
    const m = homeModel(save);
    expect(m.feature.verb).toBe('Play again');
    expect(m.feature.tile.ep.id).toBe('pilot');
  });

  it('an episode in progress becomes the banner Resume and a Continue watching tile at its chapter', () => {
    const save = { ...emptySave(), inProgress: { episode: 'pilot', code: 'X', step: 4 } };
    const m = homeModel(save);
    expect(m.feature.verb).toBe('Resume');
    expect(m.continuing?.ep.id).toBe('pilot');
    expect(m.continuing?.progress).toBeCloseTo(m.tiles[0]!.chapters[4]!.start, 9);
    expect(m.continuing!.progress!).toBeGreaterThan(0);
  });

  it('lists the five cast members by the episode they join', () => {
    expect(homeModel(emptySave()).cast.map((c) => c.joins)).toEqual([1, 1, 2, 3, 4]);
  });
});
