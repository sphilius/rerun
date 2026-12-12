import { describe, expect, it } from 'vitest';
import { FORMS, formIndex, titanFor } from '../src/sim/garage';
import { GIANTS, giantDefFor, giantInputs, giantRules } from '../src/sim/giant';
import { episodeCodec } from '../src/save/episodeCodec';

/** R10.1: the seven forms of the Mecha Garage, in the giant sim and in share codes. */
describe('the seven forms (R10.1)', () => {
  const ep3 = GIANTS.cliffhanger!;
  const ep4 = GIANTS['series-finale']!;

  it('lists seven forms, and each fight offers only forms whose mechs are in the story', () => {
    expect(FORMS).toHaveLength(7);
    expect(GIANTS.pilot!.forms).toBeUndefined();
    expect(GIANTS['previously-on']!.forms).toBeUndefined();
    for (const k of ep3.forms!) expect(FORMS[k]!.mechs).not.toContain(4);
    expect(FORMS[ep3.forms![0]!]!.id).toBe('broken-colossus');
    expect(FORMS[ep4.forms![0]!]!.id).toBe('colossus');
    const all = new Set([...ep3.forms!, ...ep4.forms!]);
    expect(all.size).toBe(7);
    for (const def of [ep3, ep4]) expect(FORMS[def.forms![0]!]!.cost).toBe(0);
  });

  it('offers every form with every loadout before the first move, and fits the default when none is named', () => {
    const r = giantRules(ep4);
    const s = r.init(1);
    expect(giantInputs(ep4, s)).toHaveLength(27 * ep4.forms!.length);
    const fitted = r.step(s, { titan: 'fit', loadout: 0 });
    expect(fitted.form).toBe(formIndex('colossus'));
    expect(() => r.step(s, { titan: 'fit', loadout: 0, form: formIndex('broken-colossus') })).toThrow();
  });

  it('builds each form on top of the parts', () => {
    const shell = titanFor(ep3, 0, formIndex('siege-shell'));
    expect(shell.titan.hp).toBe(titanFor(ep3, 0).titan.hp + 8);
    expect(shell.titan.punch).toEqual([ep3.titan.punch[0] - 1, ep3.titan.punch[1] - 1]);
    expect(shell.titan.name).toMatch(/^Siege Shell/);
    expect(titanFor(ep3, 0, formIndex('ground-knight')).titan.guardShift).toBe(2);
    expect(titanFor(ep4, 0, formIndex('sky-trio')).buildingAimQuarters).toBe(ep4.buildingAimQuarters - 1);
    expect(titanFor(ep4, 0, formIndex('colossus')).titan).toMatchObject({ hp: titanFor(ep4, 0).titan.hp, punch: ep4.titan.punch });
  });

  it('the drill: a charged punch from the Siege Shell hits three times as hard', () => {
    const r = giantRules(ep3);
    let s = r.step(r.init(3), { titan: 'fit', loadout: 0, form: formIndex('siege-shell') });
    // R59: the Shell has no Marco to parry; it winds the drill up with a counter (a perfect sweep or heavy that stops a blow).
    s = { ...s, titan: { ...s.titan, charged: true } };
    s = r.step(s, { titan: 'punch' });
    const p = s.events.find((e) => e.e === 'punch')!;
    const [lo, hi] = giantDefFor(ep3, s).titan.punch;
    expect(p.e === 'punch' && p.dmg >= lo * 3 && p.dmg <= hi * 3 && p.dmg % 3 === 0).toBe(true);
  });

  it("the Guardian's domes stop the first unguarded blow at the building", () => {
    const r = giantRules(ep4);
    for (let seed = 1; seed < 40; seed++) {
      let s = r.step(r.init(seed), { titan: 'fit', loadout: 0, form: formIndex('guardian') });
      let domed = 0;
      while (s.outcome === 'ongoing' && domed === 0) {
        const aimed = s.aim === 'building';
        const hp = s.building.hp;
        s = r.step(s, { titan: s.cool.rarm ? 'jab' : 'punch', timing: 1 });
        if (aimed && s.outcome === 'ongoing') {
          expect(s.building.hp).toBe(hp);
          expect(s.events.some((e) => e.e === 'domes')).toBe(true);
          domed++;
        }
      }
      if (domed) return;
    }
    throw new Error('no seed aimed at the building');
  });

  it('the Sky Form punches twice and takes a quarter more', () => {
    const r = giantRules(ep4);
    const s = r.step(r.step(r.init(2), { titan: 'fit', loadout: 0, form: formIndex('sky-form') }), { titan: 'punch' });
    const def = giantDefFor(ep4, s);
    expect(def.titan.twin && def.titan.frail).toBe(true);
    const p = s.events.find((e) => e.e === 'punch')!;
    expect(p.e === 'punch' && p.dmg >= 2 * (((def.titan.punch[0] * 3) / 5) | 0)).toBe(true);
  });

  it('a fit with a form is two bytes in a share code, and comes back the same', () => {
    const input = { titan: 'fit' as const, loadout: 14, form: 5 };
    const bytes = episodeCodec.encode(input) as number[];
    expect(bytes).toEqual([0xb0 + 5, 0x90 + 14]);
    const rest = [bytes[1]!];
    expect(episodeCodec.decode(bytes[0]!, () => rest.shift()!)).toEqual(input);
    expect(episodeCodec.encode({ titan: 'fit', loadout: 3 })).toBe(0x90 + 3);
  });
});
