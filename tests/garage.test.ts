import { describe, expect, it } from 'vitest';
import { IllegalInput } from '../src/sim/core';
import { GIANTS, GIANT_RATINGS, KNOCK_THROUGH, finisherOpen, giantInputs, giantRules, needsFit, type GiantDef, type GiantState } from '../src/sim/giant';
import { episodeInputs, episodeRules, type EpisodeDef } from '../src/sim/episode';
import { FIT_BASE, episodeCodec } from '../src/save/episodeCodec';
import { BadShareCode } from '../src/save/shareCode';
import { FOAM_LOADOUT, LOADOUTS, PARTS, SLOTS, isLoadout, loadoutCode, loadoutFromIds, loadoutOf, partsOf, priceOf, titanFor } from '../src/sim/garage';
import { COLOSSUS } from '../src/sim/names';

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

  it('builds the Colossus from its parts', () => {
    const base = GIANTS['previously-on']!;
    const fist = titanFor(base, loadoutFromIds({ arms: 'steel-fist', body: 'foam-body', rig: 'foam-sword' }));
    expect(fist.titan.punch).toEqual([11, 14]);
    expect(fist.titan.hp).toBe(40);
    expect(fist.finisherBelowPct).toBe(40);
    expect(fist.titan.name).toBe(`${COLOSSUS} (steel fist, foam body, foam sword)`);
    expect(titanFor(base, 0).titan).toMatchObject({ punch: [8, 11], hp: 40 });
    const all = titanFor(base, loadoutCode([2, 2, 1]));
    expect(all.titan).toMatchObject({ punch: [7, 10], knockThrough: true, hp: 40, guardCharges: true });
    expect(all.finisherBelowPct).toBe(55);
    expect(all.finisherDmg).toBe(30);
    expect(all.flairBonus).toBe(15);
    expect(titanFor(base, loadoutCode([0, 1, 2])).titan).toMatchObject({ hp: 46, fullShove: true, brace: true, punch: [8, 11] });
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

describe('the Garage in the giant fight', () => {
  const garage = GIANTS['previously-on']!;
  const big = (over: Partial<GiantDef> = {}): GiantDef => ({ ...garage, monster: { ...garage.monster, hp: 999, hit: [8, 8] }, buildingAimQuarters: 4, ...over });
  const fitted = (d: GiantDef, loadout: number, seed = 3) => giantRules(d).step(giantRules(d).init(seed), { titan: 'fit', loadout });

  it('asks for the parts first in a Garage giant, and only there', () => {
    const rules = giantRules(garage);
    const s = rules.init(1);
    expect(needsFit(garage, s)).toBe(true);
    const legal = giantInputs(garage, s);
    expect(legal).toHaveLength(LOADOUTS);
    expect(legal.every((i) => i.titan === 'fit')).toBe(true);
    expect(() => rules.step(s, { titan: 'punch' })).toThrow(IllegalInput);
    expect(() => rules.step(s, { titan: 'fit', loadout: 27 })).toThrow(IllegalInput);
    const f = rules.step(s, { titan: 'fit', loadout: loadoutCode([0, 1, 0]) });
    expect(f.round).toBe(1);
    expect(f.titan).toMatchObject({ hp: 46, maxHp: 46 });
    expect(f.events).toEqual([{ e: 'fit', loadout: 3, hp: 46 }]);
    expect(giantInputs(garage, f).map((i) => i.titan)).toEqual(['punch', 'guard', 'charge']);
    expect(() => rules.step(f, { titan: 'fit', loadout: 0 })).toThrow(IllegalInput);
    const pilot = GIANTS.pilot!;
    expect(needsFit(pilot, giantRules(pilot).init(1))).toBe(false);
    expect(() => giantRules(pilot).step(giantRules(pilot).init(1), { titan: 'fit', loadout: 0 })).toThrow(IllegalInput);
    expect(giantRules(pilot).init(1).loadout).toBeUndefined();
  });

  it('plays a fitted Colossus exactly as a giant written with the same numbers', () => {
    const r4: GiantDef = { ...garage, garage: undefined, titan: { name: 'written', hp: 40, punch: [11, 14] } };
    for (const seed of [1, 2, 3, 4, 5]) {
      let a = giantRules(r4).init(seed);
      let b = giantRules(garage).step(giantRules(garage).init(seed), { titan: 'fit', loadout: 9 });
      for (const t of ['charge', 'punch', 'guard', 'punch', 'punch', 'punch'] as const) {
        if (a.outcome !== 'ongoing') break;
        a = giantRules(r4).step(a, { titan: t });
        b = giantRules(garage).step(b, { titan: t });
        expect(b.monster.hp).toBe(a.monster.hp);
        expect(b.titan.hp).toBe(a.titan.hp);
        expect(b.ratings).toBe(a.ratings);
      }
    }
  });

  it('steel frame: a guard shoves back a full punch; bounce core: a guard charges the next punch', () => {
    const d = big();
    const foam = giantRules(d).step(fitted(d, loadoutCode([1, 0, 0])), { titan: 'guard' });
    const frame = giantRules(d).step(fitted(d, loadoutCode([1, 1, 0])), { titan: 'guard' });
    const bounce = giantRules(d).step(fitted(d, loadoutCode([1, 2, 0])), { titan: 'guard' });
    expect(999 - foam.monster.hp).toBeLessThanOrEqual(7);
    expect(999 - frame.monster.hp).toBeGreaterThanOrEqual(11);
    expect(40 - foam.titan.hp).toBe(4);
    expect(46 - frame.titan.hp).toBe(4);
    expect(foam.titan.charged).toBe(false);
    expect(bounce.titan.charged).toBe(true);
    expect(giantInputs(d, bounce).map((i) => i.titan)).not.toContain('charge');
  });

  it('scaffold brace: an unguarded blow on the building does half', () => {
    const d = big({ monster: { ...garage.monster, hp: 999, hit: [9, 9] } });
    const braced = giantRules(d).step(fitted(d, loadoutCode([0, 0, 2])), { titan: 'charge' });
    const bare = giantRules(d).step(fitted(d, loadoutCode([0, 0, 0])), { titan: 'charge' });
    expect(bare.building.hp).toBe(d.building.hp - 9);
    expect(braced.building.hp).toBe(d.building.hp - 4);
    expect(braced.events).toContainEqual({ e: 'brace', held: 5 });
    expect(braced.cityDamage).toBe(4);
  });

  it('wrecking arm: the first charged punch throws the monster through the block, once', () => {
    const d = big({ buildingAimQuarters: 0 });
    const rules = giantRules(d);
    let s = fitted(d, loadoutCode([2, 1, 0]));
    s = rules.step(rules.step(s, { titan: 'charge' }), { titan: 'punch' });
    const knock = s.events.find((e) => e.e === 'knock-through');
    expect(knock).toEqual({ e: 'knock-through', dmg: KNOCK_THROUGH.dmg, city: KNOCK_THROUGH.city });
    expect(s.events).toContainEqual({ e: 'ratings', amount: GIANT_RATINGS.smash, why: 'smash' });
    expect(s.cityDamage).toBe(KNOCK_THROUGH.city);
    const punch = s.events.find((e) => e.e === 'punch') as { dmg: number };
    expect(999 - s.monster.hp).toBe(punch.dmg + KNOCK_THROUGH.dmg);
    s = rules.step(rules.step(s, { titan: 'charge' }), { titan: 'punch' });
    expect(s.events.some((e) => e.e === 'knock-through')).toBe(false);
    const steel = giantRules(d).step(giantRules(d).step(fitted(d, loadoutCode([1, 1, 0])), { titan: 'charge' }), { titan: 'punch' });
    expect(steel.events.some((e) => e.e === 'knock-through')).toBe(false);
  });

  it('studio spotlight: the finisher opens at 55 % and a finishing blow pays 15 more', () => {
    const d: GiantDef = { ...garage, monster: { ...garage.monster, hp: 20 } };
    const at = (loadout: number, hp: number): GiantState => {
      const s = fitted(d, loadout);
      return { ...s, titan: { ...s.titan, hp } };
    };
    expect(finisherOpen(d, at(loadoutCode([0, 0, 1]), 22))).toBe(true);
    expect(finisherOpen(d, at(loadoutCode([0, 0, 1]), 23))).toBe(false);
    expect(finisherOpen(d, at(loadoutCode([0, 0, 0]), 22))).toBe(false);
    const flair = (loadout: number) => giantRules(d).step(at(loadout, 10), { titan: 'finisher' }).events.find((e) => e.e === 'ratings' && e.why === 'flair');
    expect(flair(loadoutCode([0, 0, 1]))).toEqual({ e: 'ratings', amount: GIANT_RATINGS.flair + 15, why: 'flair' });
    expect(flair(loadoutCode([0, 0, 0]))).toEqual({ e: 'ratings', amount: GIANT_RATINGS.flair, why: 'flair' });
  });

  it('a retake of the giant fight asks for the parts again', () => {
    const hopeless: GiantDef = { ...GIANTS['previously-on']!, monster: { ...GIANTS['previously-on']!.monster, hit: [99, 99] } };
    const ep: EpisodeDef = { id: 'giant-only', phases: [{ kind: 'giant', giant: hopeless }], retries: 1 };
    const rules = episodeRules(ep);
    let s = rules.init(4);
    expect(episodeInputs(ep, s)).toHaveLength(LOADOUTS);
    s = rules.step(s, { titan: 'fit', loadout: 0 });
    while (s.giant!.outcome === 'ongoing') s = rules.step(s, { titan: 'punch' });
    expect(s.giant!.outcome).toBe('lost');
    s = rules.step(s, { retry: true });
    expect(needsFit(GIANTS['previously-on']!, s.giant!)).toBe(true);
    expect(episodeInputs(ep, s)).toHaveLength(LOADOUTS);
  });

  it('writes a fit as one share-code byte and reads it back', () => {
    for (let loadout = 0; loadout < LOADOUTS; loadout++) {
      const b = episodeCodec.encode({ titan: 'fit', loadout }) as number;
      expect(b).toBe(FIT_BASE + loadout);
      expect(episodeCodec.decode(b)).toEqual({ titan: 'fit', loadout });
    }
    expect(() => episodeCodec.decode(FIT_BASE + LOADOUTS)).toThrow(BadShareCode);
    expect(() => episodeCodec.encode({ titan: 'fit', loadout: 40 })).toThrow();
  });
});
