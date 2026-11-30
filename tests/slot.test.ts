import { describe, expect, it } from 'vitest';
import { EPISODE_BOTS, runEpisodeBot } from '../src/bots/episodeBots';
import { halcyonSlot, performanceGrade, performancePoints, popularityGrade, SLOTS, type Slot } from '../src/rank/slot';
import { EPISODES, emptyReport } from '../src/sim/episode';
import { SEASON } from '../src/story';

const pilot = EPISODES.pilot!;
const par = SEASON[0]!.par;
const rank = (s: Slot) => (SLOTS as readonly string[]).indexOf(s);

describe('Evermore time slot', () => {
  it('a clean, popular run is Prime Time; a lost one is Off the Air', () => {
    const r = { ...emptyReport(), ratings: par };
    expect(halcyonSlot(r, par, true).slot).toBe('Prime Time');
    expect(halcyonSlot(r, par, false).slot).toBe('Off the Air');
  });

  it('keeps popularity and performance apart: a popular but messy run drops out of Prime Time', () => {
    const messy = { ...emptyReport(), ratings: par * 2, retries: 1, buildingsLost: 1 };
    const s = halcyonSlot(messy, par, true);
    expect(s.popularity).toBe('A');
    expect(s.performance).not.toBe('A');
    expect(s.slot).not.toBe('Prime Time');
  });

  it('grades on the documented thresholds', () => {
    expect([1, 0.9, 0.6, 0.35, 0.1].map((x) => popularityGrade(Math.round(x * 100), 100))).toEqual(['A', 'A', 'B', 'C', 'D']);
    expect([100, 85, 65, 40, 0].map(performanceGrade)).toEqual(['A', 'A', 'B', 'C', 'D']);
    expect(performancePoints({ ...emptyReport(), retries: 9 })).toBe(0);
  });

  it('over 100 Pilots, the style bot rates a better median slot than the greedy bot', () => {
    const median = (bot: number) => {
      const ranks = Array.from({ length: 100 }, (_, i) => {
        const run = runEpisodeBot(pilot, EPISODE_BOTS[bot]!, i + 1);
        return rank(halcyonSlot(run.state.report, par, run.won).slot as Slot);
      }).sort((a, b) => a - b);
      return ranks[50]!;
    };
    const style = median(2);
    const greedy = median(1);
    expect(style).toBeLessThan(greedy);
    expect(style).toBeLessThanOrEqual(rank('Late Night'));
  });
});
