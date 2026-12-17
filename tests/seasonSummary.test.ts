import { describe, expect, it } from 'vitest';
import { emptySave, recordRun } from '../src/save/save';
import { isLastAired, seasonSummary } from '../src/app/view/season';
import { SEASON, hasAired } from '../src/story';

/** R4.9: the season so far, on Evermore and on the last aired episode's end card. */
describe('the season so far (R4.9)', () => {
  // R6 changed this test on purpose: the finale has aired, so all four are in the season. R12: five, the finale in two parts.
  // R50 (owner, 12 Dec) changed it again on purpose: eight episodes.
  it('all eight episodes have aired, the finale last', () => {
    expect(SEASON.filter((e) => hasAired(e.id)).map((e) => e.id)).toEqual(['pilot', 'previously-on', 'cliffhanger', 'terms-and-conditions', 'finale-part-one', 'the-notes', 'master-tape', 'series-finale']);
    expect(isLastAired('finale-part-one')).toBe(false);
    expect(isLastAired('series-finale')).toBe(true);
    expect(isLastAired('cliffhanger')).toBe(false);
    expect(isLastAired('pilot')).toBe(false);
  });

  // R6 changed this test on purpose: four aired episodes to watch, so three watched is not yet complete.
  it('sums the best of each aired episode and knows when every one is watched', () => {
    expect(seasonSummary(emptySave())).toMatchObject({ aired: 8, watched: 0, score: 0, complete: false });
    let s = recordRun(emptySave(), 'pilot', 190, 'A', 'Prime Time');
    s = recordRun(s, 'previously-on', 250, 'B');
    expect(seasonSummary(s)).toMatchObject({ watched: 2, score: 440, complete: false });
    s = recordRun(s, 'cliffhanger', 300, 'C');
    s = recordRun(s, 'pilot', 100, 'D');
    expect(seasonSummary(s)).toMatchObject({ watched: 3, score: 740, complete: false });
    s = recordRun(s, 'finale-part-one', 230, 'F');
    expect(seasonSummary(s)).toMatchObject({ watched: 4, score: 970, complete: false });
    s = recordRun(s, 'terms-and-conditions', 10, 'G');
    s = recordRun(s, 'the-notes', 20, 'H');
    s = recordRun(s, 'master-tape', 30, 'I');
    expect(seasonSummary(s)).toMatchObject({ watched: 7, score: 1030, complete: false });
    s = recordRun(s, 'series-finale', 600, 'E');
    const sum = seasonSummary(s);
    expect(sum).toMatchObject({ watched: 8, score: 1630, complete: true });
    expect(sum.episodes[0]).toEqual({ number: 1, title: 'Pilot', best: 190, slot: 'Prime Time' });
  });
});

describe('the season complete (R6.6)', async () => {
  const { noteEnding } = await import('../src/save/save');
  const { homeModel } = await import('../src/app/view/home');
  const { ENDING_NAMES, endingLine } = await import('../src/app/view/season');
  const watched = ['pilot', 'previously-on', 'cliffhanger', 'terms-and-conditions', 'finale-part-one', 'the-notes', 'master-tape'].reduce((s, id) => recordRun(s, id, 100, 'C'), emptySave());

  it('knows the ending the finale\'s best run took, and has none before the finale is watched', () => {
    expect(seasonSummary(watched).ending).toBeNull();
    const s = noteEnding(recordRun(watched, 'series-finale', 600, 'F'), 'series-finale', 'end', true);
    expect(seasonSummary(s)).toMatchObject({ complete: true, watched: 8, score: 1300, ending: 'end' });
    expect(ENDING_NAMES.end).toBe('the true ending');
  });

  it('puts the ending on the finale\'s tile, with the endings seen', () => {
    let s = noteEnding(recordRun(watched, 'series-finale', 600, 'F'), 'series-finale', 'record', true);
    const tile = homeModel(s).tiles[7]!;
    expect(tile).toMatchObject({ ending: 'record', endings: ['record'] });
    s = noteEnding(s, 'series-finale', 'end', false);
    expect(homeModel(s).tiles[7]!.endings).toEqual(['record', 'end']);
    expect(homeModel(s).tiles[0]!.ending).toBeNull();
  });

  it('says on the end card which ending it was, and whether another is left', () => {
    expect(endingLine('end', 0, 1)).toBe('You ended the broadcast: the true ending. Spectrum Five! is off the air for good. There is another ending.');
    expect(endingLine('record', 160, 2)).toBe('You went for record ratings: +160. Evermore renewed the show, and something is coming back. You have seen both endings.');
  });

  it('after the finale, autoplay goes back to Evermore with nothing upcoming', async () => {
    const { autoplayPlan } = await import('../src/app/view/autoplay');
    expect(autoplayPlan('series-finale', true, true)).toMatchObject({ primary: { kind: 'home' }, label: 'Back to Evermore', upcoming: null });
    expect(autoplayPlan('cliffhanger', true, true).primary).toEqual({ kind: 'play', id: 'terms-and-conditions' });
    expect(autoplayPlan('finale-part-one', true, true).primary).toEqual({ kind: 'play', id: 'the-notes' });
    expect(autoplayPlan('master-tape', true, true).primary).toEqual({ kind: 'play', id: 'series-finale' });
  });
});
