import { describe, expect, it } from 'vitest';
import { emptySave, recordRun } from '../src/save/save';
import { isLastAired, seasonSummary } from '../src/app/view/season';
import { SEASON, hasAired } from '../src/story';

/** R4.9: the season so far, on Halcyon and on the last aired episode's end card. */
describe('the season so far (R4.9)', () => {
  // R6 changed this test on purpose: the finale has aired, so all four are in the season.
  it('all four episodes have aired, the finale last', () => {
    expect(SEASON.filter((e) => hasAired(e.id)).map((e) => e.id)).toEqual(['pilot', 'previously-on', 'cliffhanger', 'series-finale']);
    expect(isLastAired('series-finale')).toBe(true);
    expect(isLastAired('cliffhanger')).toBe(false);
    expect(isLastAired('pilot')).toBe(false);
  });

  // R6 changed this test on purpose: four aired episodes to watch, so three watched is not yet complete.
  it('sums the best of each aired episode and knows when every one is watched', () => {
    expect(seasonSummary(emptySave())).toMatchObject({ aired: 4, watched: 0, score: 0, complete: false });
    let s = recordRun(emptySave(), 'pilot', 190, 'A', 'Prime Time');
    s = recordRun(s, 'previously-on', 250, 'B');
    expect(seasonSummary(s)).toMatchObject({ watched: 2, score: 440, complete: false });
    s = recordRun(s, 'cliffhanger', 300, 'C');
    s = recordRun(s, 'pilot', 100, 'D');
    expect(seasonSummary(s)).toMatchObject({ watched: 3, score: 740, complete: false });
    s = recordRun(s, 'series-finale', 600, 'E');
    const sum = seasonSummary(s);
    expect(sum).toMatchObject({ watched: 4, score: 1340, complete: true });
    expect(sum.episodes[0]).toEqual({ number: 1, title: 'Pilot', best: 190, slot: 'Prime Time' });
  });
});
