import { describe, expect, it } from 'vitest';
import { BOSSES, FIGHTS, SHARDS, SHARD_TARGET, battleRules, drainedColours, legalInputs, movesFor, occupied, panelAt, panelOf, tileAt } from '../src/sim/battle';
import { battleCodec } from '../src/save/battleCodec';

/** R9.2: violet shards on the board. */
describe('violet shards (R9.2)', () => {
  const fight = FIGHTS.static!;
  const rules = battleRules(fight);

  it('stand in the later fights only, and drain their own tile\'s colour from the whole floor', () => {
    expect(FIGHTS.pilot!.shards).toBeUndefined();
    expect(FIGHTS.recap!.shards).toBeUndefined();
    expect(fight.shards).toEqual([tileAt(1, 3)]);
    expect(FIGHTS.rerun!.shards).toHaveLength(1);
    expect(BOSSES.achrom!.shards).toHaveLength(2);
    const s = rules.init(1);
    const colour = panelOf(tileAt(1, 3));
    expect(drainedColours(s)).toEqual([colour]);
    for (let t = 0; t < 36; t++) expect(panelAt(s, t) === -1).toBe(panelOf(t) === colour || (s.grey ?? []).includes(t));
  });

  it('block a walk, and can be struck from next to them', () => {
    const s = rules.init(1);
    expect(occupied(s).has(tileAt(1, 3))).toBe(true);
    const cal = s.heroes[0]!;
    expect(movesFor(fight, s, cal)).not.toContain(tileAt(1, 3));
    cal.tile = tileAt(1, 4);
    expect(legalInputs(s, fight)).toContainEqual({ hero: 0, act: 'strike', target: SHARD_TARGET });
    cal.tile = tileAt(3, 5);
    expect(legalInputs(s, fight)).not.toContainEqual({ hero: 0, act: 'strike', target: SHARD_TARGET });
  });

  it('break in a chain: the colour comes back, Greylings and the monster on it take the hit, and it pays', () => {
    const s = rules.init(1);
    const colour = panelOf(tileAt(1, 3));
    const cal = s.heroes[0]!;
    cal.tile = tileAt(1, 4);
    s.shards![0]!.hp = 1;
    const onColour = [...Array(36).keys()].filter((t) => panelOf(t) === colour && !occupied(s).has(t));
    const free = onColour.filter((t) => !s.squads!.some((q) => q.tile === t));
    for (const q of s.squads!) if (panelOf(q.tile) === colour) q.tile = tileAt(5, 0);
    s.squads![0]!.tile = free[0]!;
    s.grey = [free[1]!, tileAt(5, 5)];
    s.monster.tile = free[2]!;
    const hp = s.monster.hp;
    const after = rules.step(s, { hero: 0, act: 'strike', target: SHARD_TARGET });
    const ev = after.events.find((e) => e.e === 'shatter') as { colour: number; bodies: number[]; monster: number };
    expect(ev.colour).toBe(colour);
    expect(ev.bodies).toHaveLength(1); // R49: each Greyling is its own unit
    expect(ev.monster).toBe(SHARDS.chainMonster);
    expect(after.monster.hp).toBe(hp - SHARDS.chainMonster);
    expect(after.squads![0]!.bodies.every((b) => b.hp === 6 - SHARDS.chainBody)).toBe(true);
    expect(after.grey).toEqual([tileAt(5, 5)]);
    expect(drainedColours(after)).toEqual([]);
    expect(after.events).toContainEqual({ e: 'ratings', points: SHARDS.chainRatings, why: 'chain' });
    expect(occupied(after).has(tileAt(1, 3))).toBe(false);
  });

  it('go through a share code both ways', () => {
    for (const target of [SHARD_TARGET, SHARD_TARGET + 1]) {
      const input = { hero: 2, act: 'strike' as const, target };
      const b = battleCodec.encode(input);
      expect(battleCodec.decode(b as number, () => 0)).toEqual(input);
    }
  });
});
