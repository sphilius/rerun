import { describe, expect, it } from 'vitest';
import { DISTRICTS, EPISODES, SIGHTINGS, SIGHTING_ROUNDS, episodeFromRulesId, episodeRules, openSightings } from '../src/sim/episode';
import { EPISODE_BOTS, runEpisodeBot } from '../src/bots/episodeBots';
import { SEASON } from '../src/story';
import { GREYLINGS } from '../src/save/save';

/** R11.1: the district map's Greyling sightings, short side fights between episodes. */
describe('districts and sightings (R11.1)', () => {
  it('pins each episode to one district, and two more districts hold only sightings', () => {
    expect(DISTRICTS).toHaveLength(6);
    expect(DISTRICTS.flatMap((d) => d.episodes ?? []).sort()).toEqual(SEASON.map((e) => e.id).sort());
  });

  // R50 changed this test on purpose: eight episodes, one sighting after each from episode 3 on.
  it('opens two sightings after the Pilot, three after episode 2, and one after every later episode (R12, R20.4, R50)', () => {
    expect(SEASON.map((e) => SIGHTINGS.filter((s) => s.after === e.id).length)).toEqual([2, 3, 1, 1, 1, 1, 1, 1]);
    expect(openSightings(() => false)).toEqual([]);
    expect(openSightings((id) => id === 'pilot').map((s) => s.after)).toEqual(['pilot', 'pilot']);
  });

  it('uses roster units no episode uses, each once, within the 2006 audience', () => {
    const episodeUnits = new Set(Object.values(EPISODES).flatMap((ep) => ep.phases.flatMap((p) => (p.kind === 'battle' ? (p.fight.squads ?? []) : []))));
    const units = SIGHTINGS.flatMap((s) => s.ep.phases.flatMap((p) => (p.kind === 'battle' ? (p.fight.squads ?? []) : [])));
    expect(new Set(units).size).toBe(units.length);
    for (const u of units) {
      expect(episodeUnits.has(u)).toBe(false);
      expect(u).toBeLessThan(GREYLINGS); // R49: units are roster ids, one Greyling each
    }
  });

  it('builds back from its share code rules id', () => {
    for (const s of SIGHTINGS) expect(episodeFromRulesId(episodeRules(s.ep).id)).toEqual(s.ep);
  });

  it.each(SIGHTINGS.map((s) => [s.id, s] as const))('%s is a short scene the bots win, and random play mostly does not', (_id, s) => {
    const [random, greedy, style] = EPISODE_BOTS.map((b) => Array.from({ length: 60 }, (_, i) => runEpisodeBot(s.ep, b, i + 1)));
    const rate = (runs: typeof style) => runs!.filter((r) => r.won).length / runs!.length;
    expect(rate(style)).toBeGreaterThanOrEqual(0.9);
    expect(rate(greedy)).toBeGreaterThanOrEqual(0.9);
    expect(rate(random)).toBeLessThanOrEqual(0.3);
    const rounds = style!.filter((r) => r.won).map((r) => r.state.report.rounds).sort((a, b) => a - b);
    expect(rounds[rounds.length >> 1]).toBeLessThanOrEqual(SIGHTING_ROUNDS);
  });
});
