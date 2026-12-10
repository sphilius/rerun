import { describe, expect, it } from 'vitest';
import { GAUGE_BANDS, episodeProgress, gaugeReading, parFor } from '../src/app/view/gauge';
import { SEASON } from '../src/story';
import { PALETTES } from '../src/app/palette';

describe('the ratings gauge (R47)', () => {
  it('starts in Steady, not in Losing viewers, before anything has happened', () => {
    expect(gaugeReading(0, 180, 0).name).toBe('Steady');
  });

  it('reads pace against par so far, in the audience-level bands', () => {
    expect(gaugeReading(180 * 0.5 * 0.5, 180, 0.5).band).toBe(0);
    expect(gaugeReading(180 * 0.5 * 0.8, 180, 0.5).band).toBe(1);
    expect(gaugeReading(180 * 0.5 * 1.1, 180, 0.5).band).toBe(2);
    expect(gaugeReading(180 * 0.5 * 1.5, 180, 0.5).band).toBe(3);
    expect(gaugeReading(180, 180, 1).name).toBe('Trending');
    expect(gaugeReading(180 * 1.25, 180, 1).name).toBe('Must-see TV');
    expect(gaugeReading(180 * 0.5, 180, 1).name).toBe('Losing viewers');
  });

  it('moves the needle right as ratings rise, and stays on the dial', () => {
    const at = [0, 40, 80, 160, 400, 4000].map((r) => gaugeReading(r, 250, 0.5).at);
    for (let i = 1; i < at.length; i++) expect(at[i]!).toBeGreaterThanOrEqual(at[i - 1]!);
    expect(Math.min(...at)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...at)).toBeLessThanOrEqual(1);
  });

  it('counts the episode played: phases won plus the monster health gone', () => {
    expect(episodeProgress(0, [1, 1, 1, 1], 100, 100)).toBe(0);
    expect(episodeProgress(1, [1, 1, 1, 1], 50, 100)).toBeCloseTo(0.375);
    expect(episodeProgress(4, [1, 1, 1, 1], 0, 100)).toBe(1);
    expect(episodeProgress(0, [12, 88], 0, 12)).toBeCloseTo(0.12);
    expect(episodeProgress(1, [12, 88], 44, 88)).toBeCloseTo(0.56);
  });

  it('finds every episode par, with a fallback', () => {
    for (const ep of SEASON) expect(parFor(ep.id)).toBe(ep.par);
    expect(parFor('no-such-fight')).toBeGreaterThan(0);
    expect(GAUGE_BANDS).toHaveLength(4);
  });
});

describe('the palettes (R47)', () => {
  it('give every palette the same tokens, and no rainbow title', () => {
    const keys = Object.keys(PALETTES.primetime.tokens).sort();
    for (const p of Object.values(PALETTES)) {
      expect(Object.keys(p.tokens).sort()).toEqual(keys);
      const hues = (p.tokens['--ui-logo-fill']!.match(/#[0-9a-f]{6}/gi) ?? []).length;
      expect(hues).toBeLessThanOrEqual(4);
    }
  });
});
