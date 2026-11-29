import { describe, expect, it } from 'vitest';
import { emptySave, recordRun } from '../src/save/save';
import { isLastAired, seasonSummary } from '../src/app/view/season';
import { SEASON, hasAired } from '../src/story';

/** R4.9: the season so far, on Halcyon and on the last aired episode's end card. */
describe('the season so far (R4.9)', () => {
  it('three episodes have aired (cut line A), and the finale has not', () => {
    expect(SEASON.filter((e) => hasAired(e.id)).map((e) => e.id)).toEqual(['pilot', 'previously-on', 'cliffhanger']);
    expect(isLastAired('cliffhanger')).toBe(true);
    expect(isLastAired('pilot')).toBe(false);
  });

  it('sums the best of each aired episode and knows when every one is watched', () => {
    expect(seasonSummary(emptySave())).toMatchObject({ aired: 3, watched: 0, score: 0, complete: false });
    let s = recordRun(emptySave(), 'pilot', 190, 'A', 'Prime Time');
    s = recordRun(s, 'previously-on', 250, 'B');
    expect(seasonSummary(s)).toMatchObject({ watched: 2, score: 440, complete: false });
    s = recordRun(s, 'cliffhanger', 300, 'C');
    s = recordRun(s, 'pilot', 100, 'D');
    const sum = seasonSummary(s);
    expect(sum).toMatchObject({ watched: 3, score: 740, complete: true });
    expect(sum.episodes[0]).toEqual({ number: 1, title: 'Pilot', best: 190, slot: 'Prime Time' });
  });
});
