import { describe, expect, it } from 'vitest';
import { GIANTS } from '../src/sim/giant';
import { FOAM_LOADOUT, LOADOUTS, PARTS, SLOTS, isLoadout, loadoutCode, loadoutFromIds, loadoutOf, partsOf, priceOf, titanFor } from '../src/sim/garage';

describe('the Garage: slots and parts', () => {
  it('has three slots of three parts, the first of each the free foam prop, and six to buy', () => {
    expect(SLOTS).toEqual(['arms', 'body', 'rig']);
    for (const slot of SLOTS) {
      expect(PARTS[slot]).toHaveLength(3);
      expect(PARTS[slot][0]!.cost).toBe(0);
      for (const p of PARTS[slot].slice(1)) expect(p.cost).toBeGreaterThan(0);
      for (const p of PARTS[slot]) expect(p.slot).toBe(slot);
    }
    const ids = SLOTS.flatMap((s) => PARTS[s].map((p) => p.id));
    expect(new Set(ids).size).toBe(9);
  });

  it('writes a loadout as one number from 0 to 26 and reads it back', () => {
    for (let code = 0; code < LOADOUTS; code++) expect(loadoutCode(loadoutOf(code))).toBe(code);
    expect(loadoutOf(FOAM_LOADOUT)).toEqual([0, 0, 0]);
    expect(() => loadoutOf(27)).toThrow(RangeError);
    expect(() => loadoutOf(1.5)).toThrow(RangeError);
    expect(isLoadout(26)).toBe(true);
    expect(isLoadout(-1)).toBe(false);
    expect(loadoutFromIds({ arms: 'steel-fist', body: 'foam-body', rig: 'foam-sword' })).toBe(9);
  });

  it('builds the Titan from its parts, and the steel fist on foam is the R4 Titan exactly', () => {
    const base = GIANTS['previously-on']!;
    const r4 = titanFor(base, loadoutFromIds({ arms: 'steel-fist', body: 'foam-body', rig: 'foam-sword' }));
    expect(r4.titan.punch).toEqual(base.titan.punch);
    expect(r4.titan.hp).toBe(base.titan.hp);
    expect(r4.finisherBelowPct).toBe(base.finisherBelowPct);
    expect(r4.titan.name).toBe('Prism Titan (steel fist, foam body, foam sword)');
    const all = titanFor(base, loadoutCode([2, 2, 1]));
    expect(all.titan).toMatchObject({ punch: [7, 10], knockThrough: true, hp: 40, guardShift: 2, fullShove: true });
    expect(all.finisherBelowPct).toBe(70);
    expect(all.flairBonus).toBe(15);
    expect(titanFor(base, loadoutCode([0, 1, 2])).titan).toMatchObject({ hp: 52, brace: 4, punch: [8, 11] });
  });

  it('is pure and safe to apply twice', () => {
    const base = GIANTS.cliffhanger!;
    const once = titanFor(base, 13);
    expect(titanFor(once, 5)).toBe(once);
    expect(titanFor(base, 13)).toEqual(once);
    expect(base.fitted).toBeUndefined();
  });

  it('prices a loadout by the parts not owned yet', () => {
    expect(priceOf(FOAM_LOADOUT, [])).toBe(0);
    const code = loadoutCode([1, 1, 0]);
    const [arms, body] = partsOf(code);
    expect(priceOf(code, [])).toBe(arms.cost + body.cost);
    expect(priceOf(code, [arms.id])).toBe(body.cost);
  });
});
