import { describe, expect, it } from 'vitest';
import { emptySave, recordRun } from '../src/save/save';
import { homeModel } from '../src/app/view/home';

describe('the Halcyon home screen model', () => {
  it('a fresh save features the Pilot with Play and lists all four episodes, only the Pilot aired', () => {
    const m = homeModel(emptySave());
    expect(m.feature.verb).toBe('Play');
    expect(m.feature.tile.ep.id).toBe('pilot');
    expect(m.tiles.map((t) => t.state)).toEqual(['new', 'unaired', 'unaired', 'unaired']);
    expect(m.continuing).toBeNull();
    expect(m.tiles[0]!.chapters.length).toBeGreaterThan(0);
    expect(m.tiles[1]!.chapters).toEqual([]);
  });

  it('a watched Pilot shows its best score and the banner offers it again', () => {
    const m = homeModel(recordRun(emptySave(), 'pilot', 150, 'CODE'));
    expect(m.tiles[0]!.state).toBe('watched');
    expect(m.tiles[0]!.best).toBe(150);
    expect(m.feature.verb).toBe('Play again');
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
