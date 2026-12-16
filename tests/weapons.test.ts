import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ASSET_INDEX } from '../src/app/assets/index.gen';
import { EPISODES, episodeFromRulesId, episodeRulesId, withAudience, withFriendlyFire } from '../src/sim/episode';
import {
  FIGHTS,
  GRID,
  blasterChance,
  WEAPONS,
  WEAPON,
  WEAPON_OF,
  battleRules,
  blasterRange,
  shotsFor,
  tileAt,
  weaponOf,
  weaponPath,
  type BattleEvent,
  type BattleInput,
  type BattleState,
  type FightDef,
} from '../src/sim/battle';
import { describeInput } from '../src/app/battleText';

/**
 * R62 (owner, 16 Dec: "each ranger should have their own custom weapon/blaster"):
 * five weapons, one per ranger, each with its own shot shape. All five on
 * Stage 4 (crates at (0,2), (5,2), (1,4) and (4,4); cameras at (0,3) and (5,3)).
 */
const full: FightDef = { ...FIGHTS.full!, id: 'weapons-full', set: 'stage4' };
const r = battleRules(full);
/** R62: the same fight with friendly fire off (the difficulty setting). */
const safe: FightDef = { ...full, friendlyFire: false };
const rOff = battleRules(safe);

/** All five morphed and placed (in colour order; -1 keeps a hero out of the way in a far corner row), the monster's aims cleared. */
function placed(seed: number, tiles: readonly number[], monster: number, rules = r): BattleState {
  const s = rules.init(seed);
  const spare = [tileAt(0, 0), tileAt(1, 0), tileAt(4, 0), tileAt(5, 0), tileAt(0, 1)];
  return {
    ...s,
    heroes: s.heroes.map((h, i) => ({ ...h, morphed: true, tile: tiles[i]! >= 0 ? tiles[i]! : spare[i]! })),
    monster: { ...s.monster, tile: monster, facing: 2, aims: [] },
  };
}

const events = (s: BattleState, e: BattleEvent['e']) => s.events.filter((x) => x.e === e);
const shoot = (hero: number, dir: 0 | 1 | 2 | 3): BattleInput => ({ hero, act: 'shoot', dir });

/** Steps the shot on seeds until it lands on the monster, and returns the state after. */
function landed(tiles: readonly number[], monster: number, input: BattleInput, rules = r): BattleState {
  for (let seed = 1; seed <= 60; seed++) {
    const after = rules.step(placed(seed, tiles, monster, rules), input);
    const hit = events(after, 'shoot').find((e) => e.e === 'shoot' && e.what === 'monster' && e.dmg > 0);
    if (hit) return after;
  }
  throw new Error('never landed');
}

describe('a weapon per ranger (R62)', () => {
  it('gives each colour its own named weapon, and the menu names it', () => {
    expect(WEAPON_OF).toEqual(['torch', 'reel', 'sparkler', 'mortar', 'lens']);
    expect(new Set(Object.values(WEAPONS).map((w) => w.name)).size).toBe(5);
    const s = placed(1, [-1, -1, -1, -1, -1], tileAt(3, 3));
    expect(s.heroes.map(weaponOf)).toEqual(['torch', 'reel', 'sparkler', 'mortar', 'lens']);
    expect(describeInput(s, shoot(3, 0))).toContain('Seedcase Mortar');
  });

  it('Kiln Torch: burns through to what stands behind for half (an ally too, with friendly fire on), and shoves', () => {
    const far = placed(1, [tileAt(2, 5), -1, -1, -1, -1], tileAt(2, 0));
    expect(blasterRange(full, far.heroes[0]!)).toBe(4);
    expect(shotsFor(full, far, far.heroes[0]!)).toEqual([]);
    // Yellow stands behind the monster.
    const after = landed([tileAt(2, 5), -1, tileAt(2, 1), -1, -1], tileAt(2, 2), shoot(0, 0));
    expect(events(after, 'splash')).toContainEqual({ e: 'splash', hero: 0, at: tileAt(2, 1), what: 'hero', dmg: expect.any(Number) });
    expect(after.heroes[2]!.hp).toBeLessThan(after.heroes[2]!.maxHp);
    expect(events(after, 'push').length).toBe(1);
    const spared = landed([tileAt(2, 5), -1, tileAt(2, 1), -1, -1], tileAt(2, 2), shoot(0, 0), rOff);
    expect(events(spared, 'splash')).toEqual([]);
    expect(spared.heroes[2]!.hp).toBe(spared.heroes[2]!.maxHp);
  });

  it('Kiln Torch hits harder at half HP or less', () => {
    const s = placed(1, [tileAt(2, 5), -1, -1, -1, -1], tileAt(2, 2));
    const low = { ...s, heroes: s.heroes.map((h, i) => (i === 0 ? { ...h, hp: Math.floor(h.maxHp / 2) } : h)) };
    const full1 = r.step(s, shoot(0, 0));
    const low1 = r.step(low, shoot(0, 0));
    const dmg = (st: BattleState) => (events(st, 'shoot')[0] as Extract<BattleEvent, { e: 'shoot' }>).dmg;
    if (dmg(full1) > 0 && dmg(low1) > 0) expect(dmg(low1)).toBeGreaterThan(dmg(full1));
  });

  it('Undertow Reel: pulls the monster a tile toward Ingrid, never shoves it away', () => {
    const after = landed([-1, tileAt(2, 5), -1, -1, -1], tileAt(2, 1), shoot(1, 0));
    expect(events(after, 'push')).toEqual([]);
    expect(events(after, 'pull')).toEqual([{ e: 'pull', hero: 1, from: tileAt(2, 1), to: tileAt(2, 2) }]);
    expect(after.monster.tile).toBe(tileAt(2, 2));
  });

  it('Encore Sparkler: arcs to everything beside the target, an ally included, and does not shove', () => {
    // Green stands right beside the monster.
    const after = landed([-1, -1, tileAt(2, 5), tileAt(3, 2), -1], tileAt(2, 2), shoot(2, 0));
    expect(events(after, 'push')).toEqual([]);
    const arcs = events(after, 'splash') as Extract<BattleEvent, { e: 'splash' }>[];
    expect(arcs).toContainEqual({ e: 'splash', hero: 2, at: tileAt(3, 2), what: 'hero', dmg: expect.any(Number) });
    expect(after.heroes[3]!.hp).toBeLessThan(after.heroes[3]!.maxHp);
    expect(arcs.find((a) => a.what === 'hero')!.dmg).toBeLessThanOrEqual(WEAPON.arc);
    const spared = landed([-1, -1, tileAt(2, 5), tileAt(3, 2), -1], tileAt(2, 2), shoot(2, 0), rOff);
    expect((events(spared, 'splash') as Extract<BattleEvent, { e: 'splash' }>[]).filter((a) => a.what === 'hero' || a.what === 'camera')).toEqual([]);
    expect(spared.heroes[3]!.hp).toBe(spared.heroes[3]!.maxHp);
  });

  it('Seedcase Mortar: lobs over an ally (singeing them with friendly fire on) to the monster, which it does not shove', () => {
    // Red stands between Leon and the monster; the plain bolt would stop at Red.
    const s = placed(1, [tileAt(2, 4), -1, -1, tileAt(2, 5), -1], tileAt(2, 2));
    expect(weaponPath(full, s, s.heroes[3]!, 0)).toMatchObject({ what: 'monster', dist: 3 });
    expect(shotsFor(full, s, s.heroes[3]!)).toContainEqual(shoot(3, 0));
    const after = landed([tileAt(2, 4), -1, -1, tileAt(2, 5), -1], tileAt(2, 2), shoot(3, 0));
    expect(events(after, 'push')).toEqual([]);
    expect(after.heroes[0]!.hp).toBe(after.heroes[0]!.maxHp - WEAPON.friendly);
    const spared = landed([tileAt(2, 4), -1, -1, tileAt(2, 5), -1], tileAt(2, 2), shoot(3, 0), rOff);
    expect(spared.heroes[0]!.hp).toBe(spared.heroes[0]!.maxHp);
  });

  it('Afterglow Lens: passes through allies, braces each one, and stops at the monster', () => {
    const s = placed(1, [tileAt(2, 4), -1, -1, -1, tileAt(2, 5)], tileAt(2, 2));
    expect(weaponPath(full, s, s.heroes[4]!, 0)).toMatchObject({ what: 'monster', passed: [0] });
    const after = r.step(s, shoot(4, 0));
    expect(events(after, 'glow')).toEqual([{ e: 'glow', hero: 4, target: 0 }]);
    expect(after.heroes[0]!.guard).toBe(true);
    // Friendly fire singes Red on the way through; off, the beam only braces.
    expect(after.heroes[0]!.hp).toBe(after.heroes[0]!.maxHp - WEAPON.friendly);
    expect(rOff.step(placed(1, [tileAt(2, 4), -1, -1, -1, tileAt(2, 5)], tileAt(2, 2), rOff), shoot(4, 0)).heroes[0]!.hp).toBe(after.heroes[0]!.maxHp);
  });

  it('friendly fire is on unless an episode is built without it, and the share code carries that', () => {
    const ep = EPISODES['the-notes']!;
    expect(episodeRulesId(ep)).not.toMatch(/-n$/);
    const off = withFriendlyFire(ep, false);
    expect(episodeRulesId(off)).toBe(`${episodeRulesId(ep)}-n`);
    expect(off.phases.every((p) => p.kind !== 'battle' || p.fight.friendlyFire === false)).toBe(true);
    expect(episodeFromRulesId(episodeRulesId(off))).toEqual(off);
    expect(episodeFromRulesId(episodeRulesId(withFriendlyFire(withAudience(ep, 2), false)))).toEqual(withFriendlyFire(withAudience(ep, 2), false));
    expect(withFriendlyFire(ep, true)).toBe(ep);
  });

  it('aims worse past allies: each ally passed costs WEAPON.pastAlly hit chance', () => {
    const s = placed(1, [tileAt(2, 4), -1, -1, -1, tileAt(2, 5)], tileAt(2, 2));
    const pink = s.heroes[4]!;
    expect(blasterChance(full, s, pink, 3, 1)).toBe(Math.max(GRID.chanceMin, blasterChance(full, s, pink, 3) - WEAPON.pastAlly));
  });

  it('keeps every weapon deterministic: the same seed and shot give the same state', () => {
    for (let k = 0; k < 5; k++) {
      const tiles = [0, 1, 2, 3, 4].map((i) => (i === k ? tileAt(2, 5) : -1));
      const a = r.step(placed(7, tiles, tileAt(2, 2)), shoot(k, 0));
      const b = r.step(placed(7, tiles, tileAt(2, 2)), shoot(k, 0));
      expect(a).toEqual(b);
    }
  });

  it('ships a Meshy prop for every ranger weapon, small enough for a hand prop', () => {
    for (const id of new Set(WEAPON_OF)) {
      const file = ASSET_INDEX[`model:weapon-${id}`];
      expect(file, id).toBeDefined();
      expect(readFileSync(`public/assets/${file}`).byteLength, id).toBeLessThan(400_000);
    }
  });
});
