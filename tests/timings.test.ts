import { describe, expect, it } from 'vitest';
import { MAX_SAMPLES, addSample, emptyTimings, median, parseTimings, summarise, timingsText } from '../src/app/timings';

describe('playtest timings', () => {
  it('keeps samples, drops away-from-keyboard ones (except whole episodes) and caps the list', () => {
    let t = emptyTimings();
    t = addSample(t, 'hero', 4200);
    t = addSample(t, 'hero', 200_000);
    t = addSample(t, 'hero', -1);
    t = addSample(t, 'episode', 330_000);
    expect(t.hero).toEqual([4200]);
    expect(t.episode).toEqual([330_000]);
    for (let i = 0; i < MAX_SAMPLES + 10; i++) t = addSample(t, 'line', i);
    expect(t.line.length).toBe(MAX_SAMPLES);
    expect(t.line[0]).toBe(10);
  });

  it('summarises medians in seconds, whole episodes in minutes', () => {
    let t = emptyTimings();
    for (const ms of [3000, 5000, 4000]) t = addSample(t, 'hero', ms);
    t = addSample(t, 'episode', 300_000);
    const rows = summarise(t);
    expect(rows.find((r) => r.kind === 'hero')).toMatchObject({ count: 3, median: 4 });
    expect(rows.find((r) => r.kind === 'episode')!.median).toBe(5);
    expect(rows.find((r) => r.kind === 'giant')!.median).toBeNull();
    expect(median([1, 2, 3, 4])).toBe(2.5);
    expect(timingsText(t)).toMatch(/Choosing a hero move: 4\.0 s median \(3\)/);
  });

  it('reads back what it wrote and ignores junk', () => {
    const t = addSample(emptyTimings(), 'giant', 2500);
    expect(parseTimings(JSON.stringify(t))).toEqual(t);
    expect(parseTimings('{nope')).toEqual(emptyTimings());
    expect(parseTimings(JSON.stringify({ hero: [1, 'x', -5, 2] })).hero).toEqual([1, 2]);
  });
});
