import { describe, expect, it } from 'vitest';
import { EPISODES, withAudience } from '../src/sim/episode';
import type { GiantDef } from '../src/sim/giant';
import { FOAM_LOADOUT, LOADOUTS, PARTS, SLOTS, loadoutCode, type SlotId } from '../src/sim/garage';
import { giantPlaytest, styleGiant, type GiantBot, type GiantReport } from '../src/bots/giantBots';

/**
 * R5's done-when: part choices change the giant fight. The style bot plays
 * every loadout of every Garage giant, at every audience level it can meet.
 * Never loosen one to get green; retune the parts instead (npm run bots).
 */
const SEEDS = 300;
const garageGiants: [string, number, GiantDef][] = Object.values(EPISODES).flatMap((base) =>
  (base.dial ? [0, 1, 2, 3] : [0]).flatMap((level) =>
    withAudience(base, level).phases.flatMap((p) => (p.kind === 'giant' && p.giant.garage ? [[base.id, level, p.giant] as [string, number, GiantDef]] : [])),
  ),
);

// R10: parts are compared on the fight's default form, so the form choice (tests/formBalance.test.ts) does not blur them.
const fitting = (loadout: number): GiantBot => ({ ...styleGiant, fit: (_d, rng) => [loadout, rng], form: () => undefined });
const cache = new Map<string, GiantReport>();
const play = (id: string, level: number, def: GiantDef, loadout: number): GiantReport => {
  const key = `${id}/${level}/${loadout}`;
  let r = cache.get(key);
  if (!r) cache.set(key, (r = giantPlaytest(def, fitting(loadout), SEEDS)));
  return r;
};
/** One part in its slot, the foam prop everywhere else. */
const alone = (slot: SlotId, k: number): number => loadoutCode([slot === 'arms' ? k : 0, slot === 'body' ? k : 0, slot === 'rig' ? k : 0]);

describe('the Garage has Garage giants to test', () => {
  // R50 changed this test on purpose: eight episodes, and Rustquill (4) and Spoolwick (7) grow too.
  it('in episodes 2, 3, 4, 5 and 7 (Loopwyrm\'s since R12)', () => {
    expect(new Set(garageGiants.map(([id]) => id))).toEqual(new Set(['previously-on', 'cliffhanger', 'terms-and-conditions', 'finale-part-one', 'master-tape']));
  });
});

describe.each(garageGiants)('part choices: %s at audience level %i', (id, level, def) => {
  it('change the fight: between loadouts, style wins differ by 20 points or more and score medians by 40 or more', () => {
    const all = Array.from({ length: LOADOUTS }, (_, l) => play(id, level, def, l));
    const wins = all.map((r) => r.winRate);
    const scores = all.map((r) => r.score.median);
    expect(Math.max(...wins) - Math.min(...wins)).toBeGreaterThanOrEqual(0.2);
    expect(Math.max(...scores) - Math.min(...scores)).toBeGreaterThanOrEqual(40);
  });

  it.each(SLOTS.flatMap((slot) => [1, 2].map((k) => [slot, k] as const)))('every part to buy changes the fight against the foam part (%s %i)', (slot, k) => {
    const foam = play(id, level, def, FOAM_LOADOUT);
    const part = play(id, level, def, alone(slot, k));
    const moved = Math.abs(part.winRate - foam.winRate) >= 0.05 || Math.abs(part.score.median - foam.score.median) >= 5;
    expect(moved, `${PARTS[slot][k]!.name}`).toBe(true);
  });
});

describe.each(garageGiants.filter(([, level]) => level === 0))('a trade-off in every slot: %s as written', (id, level, def) => {
  it.each(SLOTS)('neither part to buy in %s beats the other on both wins and score', (slot) => {
    const a = play(id, level, def, alone(slot, 1));
    const b = play(id, level, def, alone(slot, 2));
    const aAhead = a.winRate > b.winRate || a.score.median > b.score.median;
    const bAhead = b.winRate > a.winRate || b.score.median > a.score.median;
    expect(aAhead && bAhead, `${PARTS[slot][1]!.name} ${a.winRate}/${a.score.median} vs ${PARTS[slot][2]!.name} ${b.winRate}/${b.score.median}`).toBe(true);
  });
});

describe('the first Garage is no wall (episode 2)', () => {
  const [, , def] = garageGiants.find(([id]) => id === 'previously-on')!;

  it('the foam prop, with nothing bought, still wins at least half the time', () => {
    expect(play('previously-on', 0, def, FOAM_LOADOUT).winRate).toBeGreaterThanOrEqual(0.5);
  });

  it('the cheapest part, which any won Pilot pays for, wins at least 75 %', () => {
    const cheapest = SLOTS.flatMap((slot) => [1, 2].map((k) => ({ slot, k, cost: PARTS[slot][k]!.cost }))).sort((x, y) => x.cost - y.cost)[0]!;
    expect(play('previously-on', 0, def, alone(cheapest.slot, cheapest.k)).winRate).toBeGreaterThanOrEqual(0.75);
  });
});
