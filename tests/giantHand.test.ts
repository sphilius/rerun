import { describe, expect, it } from 'vitest';
import { GIANTS, giantCards, giantRules, type GiantState } from '../src/sim/giant';
import { CARD_KEYS, RING, cornerLine, handView, laneLine, ringTiming } from '../src/app/view/giantHand';

/** R59: the card hand and the timing bar on the kaiju fight's screen. */
describe('the kaiju fight hand', () => {
  const pilot = GIANTS.pilot!;

  it('shows all ten cards in limb order, each on its own key, and marks exactly the playable ones ready', () => {
    const g = giantRules(pilot).init(1);
    const hand = handView(pilot, g);
    expect(hand.map((c) => c.card)).toEqual(['jab', 'flurry', 'punch', 'driver', 'sweep', 'step', 'guard', 'cover', 'hop', 'finisher']);
    expect(new Set(hand.map((c) => c.key)).size).toBe(10);
    expect(hand.map((c) => c.key)).toEqual(hand.map((c) => CARD_KEYS[c.card]));
    expect(hand.filter((c) => c.state === 'ready').map((c) => c.card).sort()).toEqual([...giantCards(pilot, g)].sort());
  });

  it('says why a card cannot be played: pilot not aboard, not earned, or resting', () => {
    const kit = { grade: 0 as const, meter: 0, hpPct: 100, closeups: 0, lifts: 0 };
    let g: GiantState = giantRules(pilot, kit).init(1);
    const at = (s: GiantState, card: string) => handView(pilot, s).find((c) => c.card === card)!;
    expect(at(g, 'jab')).toMatchObject({ state: 'dead', pilot: 'Dolly' });
    expect(at(g, 'driver').state).toBe('locked');
    expect(at(g, 'driver').note).toMatch(/Steady/);
    g = giantRules(pilot, kit).step(g, { titan: 'punch' });
    if (g.outcome === 'ongoing') expect(at(g, 'punch')).toMatchObject({ state: 'resting', note: expect.stringMatching(/rests 1 more beat$/) });
  });

  it('names the telegraphed lane and how far the robot is pushed back', () => {
    const at = { ...pilot, buildingAimQuarters: 4 };
    const g = giantRules(at).init(1);
    expect(laneLine(at, g)).toMatchObject({ tone: 'warn' });
    expect(laneLine(at, { ...g, lane: 'low' }).text).toMatch(/Low/);
    expect(cornerLine({ ...g, back: 0 })).toBeNull();
    expect(cornerLine({ ...g, back: 3 })).toMatch(/Cornered/);
  });

  it('reads the timing bar: gold is perfect, the band around it clean, the rest and a run-out sloppy', () => {
    expect(ringTiming(RING.centre)).toBe(2);
    expect(ringTiming(RING.centre + RING.perfectHalf + 0.01)).toBe(1);
    expect(ringTiming(RING.centre - RING.cleanHalf - 0.01)).toBe(0);
    expect(ringTiming(0)).toBe(0);
    expect(ringTiming(1.01)).toBe(0);
  });
});
