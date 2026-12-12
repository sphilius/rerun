import { describe, expect, it } from 'vitest';
import { FIGHTS, THROW, battleRules, legalInputs, occupied, throwsFor, tileAt, distance } from '../src/sim/battle';
import { battleCodec } from '../src/save/battleCodec';
import { episodeCodec } from '../src/save/episodeCodec';

/** R9.3: throwing allies and Greyling squads. */
describe('throwing (R9.3)', () => {
  // R50: episode 2 is two heroes now; the rules of a throw are tested on its board with three.
  const fight = { ...FIGHTS.recap!, heroes: ['red', 'blue', 'yellow'] as const };
  const rules = battleRules(fight);

  it('lifts only a unit next to the thrower, onto a free tile within reach', () => {
    const s = rules.init(1);
    const [cal, ingrid, dolly] = s.heroes;
    cal!.tile = tileAt(2, 4);
    ingrid!.tile = tileAt(2, 5);
    dolly!.tile = tileAt(5, 5);
    const throws = throwsFor(fight, s, cal!);
    expect(throws.length).toBeGreaterThan(0);
    for (const t of throws) {
      if (t.act !== 'throw') throw new Error('not a throw');
      expect(t.who).toBe(1);
      expect(occupied(s).has(t.to)).toBe(false);
      expect(distance(cal!.tile!, t.to)).toBeLessThanOrEqual(THROW.reach);
    }
    expect(legalInputs(s, fight)).toContainEqual(throws[0]);
  });

  it('moves a thrown ally who keeps their turn, and pays', () => {
    const s = rules.init(1);
    const [cal, ingrid] = s.heroes;
    cal!.tile = tileAt(2, 4);
    ingrid!.tile = tileAt(2, 5);
    const to = tileAt(2, 2);
    const after = rules.step(s, { hero: 0, act: 'throw', who: 1, to });
    expect(after.heroes[1]!.tile).toBe(to);
    expect(after.heroes[1]!.acted).toBe(false);
    // R40.1: a throw is one of the thrower's two actions.
    expect(after.heroes[0]!.spent).toBe(1);
    expect(after.events).toContainEqual({ e: 'throw', hero: 0, who: 1, from: tileAt(2, 5), to, dmg: 0 });
    expect(after.events).toContainEqual({ e: 'ratings', points: THROW.allyRatings, why: 'throw' });
    const done = rules.step(after, { hero: 0, act: 'play' });
    expect(done.heroes[0]!.acted).toBe(true);
    expect(legalInputs(done, fight).some((i) => i.hero === 1)).toBe(true);
  });

  it('hurls a Greyling, who takes the fall', () => {
    const s = rules.init(1);
    const q = s.squads![0]!;
    const cal = s.heroes[0]!;
    cal.tile = [q.tile - 6, q.tile + 6, q.tile - 1, q.tile + 1].find((t) => t >= 0 && t < 36 && !occupied(s).has(t))!;
    const to = throwsFor(fight, s, cal).find((t) => t.act === 'throw' && t.who === 5)!;
    const after = rules.step(s, to);
    const moved = after.squads![0]!;
    expect(moved.tile).toBe((to as { to: number }).to);
    expect(moved.bodies.every((b) => b.hp === 6 - THROW.squadDmg)).toBe(true);
    expect(after.events).toContainEqual({ e: 'ratings', points: THROW.squadRatings, why: 'throw' });
  });

  it('goes through a share code both ways, in the battle and the episode codecs', () => {
    // R49: an ally throw is two bytes; so is a throw of Greylings 0 to 6, and a later Greyling takes an escape byte.
    for (const [input, len] of [[{ hero: 3, act: 'throw' as const, who: 2, to: 35 }, 2], [{ hero: 3, act: 'throw' as const, who: 6, to: 35 }, 2], [{ hero: 3, act: 'throw' as const, who: 5 + 13, to: 35 }, 3]] as const) {
      const bytes = battleCodec.encode(input) as number[];
      expect(bytes).toHaveLength(len);
      let k = 1;
      expect(battleCodec.decode(bytes[0]!, () => bytes[k++]!)).toEqual(input);
      k = 1;
      expect(episodeCodec.decode(bytes[0]!, () => bytes[k++]!)).toEqual(input);
    }
    expect(() => battleCodec.encode({ hero: 0, act: 'throw', who: 5 + 14, to: 0 })).toThrow();
  });
});
