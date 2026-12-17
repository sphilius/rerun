import { describe, expect, it } from 'vitest';
import { EPISODES } from '../src/sim/episode';
import { SCRIPTS, SEASON, chapters, hasAired, nextEpisode } from '../src/story';

describe('the season', () => {
  // R12 changed this test on purpose: the finale is two episodes now.
  it('lists eight episodes numbered 1 to 8, ids unique (R50)', () => {
    expect(SEASON.map((e) => e.number)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(new Set(SEASON.map((e) => e.id)).size).toBe(8);
  });

  it('an episode has aired exactly when it has a script and a playable definition', () => {
    for (const e of SEASON) expect(hasAired(e.id)).toBe(SCRIPTS[e.id] !== undefined && EPISODES[e.id] !== undefined);
    expect(hasAired('pilot')).toBe(true);
    for (const id of Object.keys(SCRIPTS)) expect(SEASON.some((e) => e.id === id)).toBe(true);
  });

  it('gives every aired episode a phase estimate per playable phase', () => {
    for (const e of SEASON.filter((x) => hasAired(x.id))) expect(e.phaseSeconds.length).toBe(EPISODES[e.id]!.phases.length);
  });

  it('chains the episodes in order and ends after the finale', () => {
    expect(nextEpisode('pilot')?.id).toBe('previously-on');
    expect(nextEpisode('cliffhanger')?.id).toBe('terms-and-conditions');
    expect(nextEpisode('terms-and-conditions')?.id).toBe('finale-part-one');
    expect(nextEpisode('finale-part-one')?.id).toBe('the-notes');
    expect(nextEpisode('the-notes')?.id).toBe('master-tape');
    expect(nextEpisode('master-tape')?.id).toBe('series-finale');
    expect(nextEpisode('series-finale')).toBeUndefined();
  });

  it('no tile text names the show it riffs on or a real streaming service', () => {
    const banned = /power rangers|morphin|zord|netflix|super sentai/i;
    for (const e of SEASON) for (const t of [e.title, e.synopsis, e.teaser, e.monster]) expect(banned.test(t), t).toBe(false);
  });
});

describe('chapters', () => {
  const pilot = SEASON[0]!;
  const ch = chapters(SCRIPTS.pilot!, pilot.phaseSeconds);

  it('has one chapter per step of the running order, in beat order', () => {
    expect(ch.length).toBe(SCRIPTS.pilot!.order.length);
    const beats = ch.map((c) => c.beat);
    expect([...beats].sort((a, b) => a - b)).toEqual(beats);
  });

  it('chapter widths are positive, sum to 1 and start where the last ended', () => {
    expect(ch.reduce((a, c) => a + c.width, 0)).toBeCloseTo(1, 9);
    ch.forEach((c, i) => {
      expect(c.width).toBeGreaterThan(0);
      if (i > 0) expect(c.start).toBeCloseTo(ch[i - 1]!.start + ch[i - 1]!.width, 9);
    });
  });

  it('the fight is the longest chapter in the Pilot, and no two chapters share a name', () => {
    const longest = ch.reduce((a, c) => (c.width > a.width ? c : a));
    expect(longest.label).toBe('Solvent');
    expect(new Set(ch.map((c) => c.label)).size).toBe(ch.length);
  });
});
