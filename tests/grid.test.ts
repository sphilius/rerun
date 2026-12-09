import { describe, expect, it } from 'vitest';
import { IllegalInput } from '../src/sim/core';
import { hashState } from '../src/sim/hash';
import { nextInt, seedRng } from '../src/sim/rng';
import {
  FIGHTS,
  SETS,
  offBoard,
  angleOf,
  angleTo,
  flankDamage,
  heightOver,
  hitChance,
  battleRules,
  colourIndex,
  distance,
  facingToward,
  legalInputs,
  movesFor,
  walksFor,
  neighbours,
  reachable,
  stepToward,
  tileAt,
  type BattleInput,
  type BattleState,
  type FightDef,
} from '../src/sim/battle';

const gridDuo: FightDef = { ...FIGHTS.duo!, id: 'grid-duo', set: 'stage4' };
const gridPilot: FightDef = { ...FIGHTS.pilot!, id: 'grid-pilot', set: 'stage4' };
const rules = battleRules(gridDuo);
const flat = new Array(36).fill(0) as number[];

/** Random legal inputs to the end. */
function randomPlay(fight: FightDef, seed: number): BattleState {
  const r = battleRules(fight);
  let s = r.init(seed);
  let pick = seedRng(seed ^ 0x9a1d);
  while (!r.isOver(s)) {
    const legal = legalInputs(s, fight);
    let k: number;
    [k, pick] = nextInt(pick, legal.length);
    s = r.step(s, legal[k]!);
  }
  return s;
}

describe('grid geometry', () => {
  it('counts steps along rows and columns and keeps neighbours on the board', () => {
    expect(distance(tileAt(0, 0), tileAt(2, 3))).toBe(5);
    expect(neighbours(tileAt(0, 0))).toEqual([tileAt(1, 0), tileAt(0, 1)]);
    expect(neighbours(tileAt(2, 2))).toHaveLength(4);
  });

  it('faces the way that looks most directly at a tile', () => {
    expect(facingToward(tileAt(2, 1), tileAt(2, 4))).toBe(2);
    expect(facingToward(tileAt(2, 1), tileAt(5, 2))).toBe(1);
    expect(facingToward(tileAt(2, 3), tileAt(2, 0))).toBe(0);
  });

  it('tells front, side and back apart for a unit facing south', () => {
    const at = tileAt(2, 2);
    expect(angleOf(at, 2, tileAt(2, 3))).toBe('front');
    expect(angleOf(at, 2, tileAt(1, 2))).toBe('side');
    expect(angleOf(at, 2, tileAt(2, 1))).toBe('back');
  });

  it('walks a set number of steps, climbing at most one level a step', () => {
    expect(reachable(flat, tileAt(0, 0), 1, new Set())).toEqual([tileAt(1, 0), tileAt(0, 1)]);
    const wall = [...flat];
    wall[tileAt(1, 0)] = 2;
    expect(reachable(wall, tileAt(0, 0), 2, new Set())).not.toContain(tileAt(1, 0));
    const step = [...wall];
    step[tileAt(0, 1)] = 1;
    step[tileAt(1, 1)] = 2;
    expect(reachable(step, tileAt(0, 0), 2, new Set())).toContain(tileAt(1, 1));
  });

  it('passes through friends but never ends on them, and never passes the blocked', () => {
    const friend = tileAt(1, 0);
    const out = reachable(flat, tileAt(0, 0), 2, new Set([friend]), new Set([friend]));
    expect(out).toContain(tileAt(2, 0));
    expect(out).not.toContain(friend);
    expect(reachable(flat, tileAt(0, 0), 2, new Set([friend]))).not.toContain(tileAt(2, 0));
  });

  it('finds the first step toward a goal, and none when already next to it', () => {
    expect(stepToward(flat, tileAt(0, 0), tileAt(0, 3), new Set())).toBe(tileAt(0, 1));
    expect(stepToward(flat, tileAt(0, 2), tileAt(0, 3), new Set())).toBe(-1);
  });

  it('gives every set 36 heights from 0 to 2 and free, distinct start tiles', () => {
    for (const set of Object.values(SETS)) {
      expect(set.heights).toHaveLength(36);
      expect(set.heights.every((h) => h >= 0 && h <= 2)).toBe(true);
      const starts = [...set.heroStart, set.monsterStart, ...set.squadStart];
      expect(new Set(starts).size).toBe(starts.length);
    }
  });
});

describe('grid fights', () => {
  it('puts the heroes on their marks and the monster on its tile, facing the heroes', () => {
    const s = rules.init(1);
    expect(s.heroes.map((h) => h.tile)).toEqual([SETS.stage4!.heroStart[0], SETS.stage4!.heroStart[1]]);
    expect(s.monster.tile).toBe(SETS.stage4!.monsterStart);
    expect(s.monster.facing).toBe(2);
  });

  it('leaves a fight without a set exactly as before: no tiles, no moves', () => {
    const s = battleRules(offBoard(FIGHTS.duo!)).init(1);
    expect(s.monster.tile).toBeUndefined();
    expect(s.heroes.every((h) => h.tile === undefined)).toBe(true);
    expect(legalInputs(s).some((i) => i.act === 'move')).toBe(false);
  });

  it('only lets a hero strike from within reach, and walking there opens it', () => {
    const start = rules.init(1);
    const s: BattleState = { ...start, heroes: start.heroes.map((h, i) => (i === 0 ? { ...h, tile: tileAt(2, 3) } : h)) };
    const red = s.heroes[0]!;
    expect(legalInputs(s, gridDuo).some((i) => i.hero === 0 && i.act === 'strike')).toBe(false);
    const goal = walksFor(gridDuo, s, red).walk.find((t) => distance(t, s.monster.tile!) === 1);
    expect(goal).toBeDefined();
    const moved = rules.step(s, { hero: 0, act: 'move', to: goal! });
    expect(moved.heroes[0]!.tile).toBe(goal);
    expect(legalInputs(moved, gridDuo).some((i) => i.hero === 0 && i.act === 'strike')).toBe(true);
  });

  it('gives each hero two actions a round (R40.1): a hero who started finishes their turn, and may walk twice', () => {
    const s = rules.init(1);
    const to = walksFor(gridDuo, s, s.heroes[0]!).walk[0]!;
    const moved = rules.step(s, { hero: 0, act: 'move', to });
    const legal = legalInputs(moved, gridDuo);
    expect(legal.every((i) => i.hero === 0)).toBe(true);
    expect(legal.some((i) => i.act === 'move')).toBe(true);
    expect(() => rules.step(moved, { hero: 1, act: 'play' })).toThrow(IllegalInput);
    const acted = rules.step(moved, { hero: 0, act: 'play' });
    expect(acted.heroes[0]!.acted).toBe(true);
    expect(legalInputs(acted, gridDuo).some((i) => i.hero === 0)).toBe(false);
    expect(legalInputs(acted, gridDuo).some((i) => i.hero === 1 && i.act === 'move')).toBe(true);
    const twice = rules.step(rules.step(s, { hero: 0, act: 'play' }), { hero: 0, act: 'play' });
    expect(twice.heroes[0]!.acted).toBe(true);
    expect(twice.round).toBe(s.round);
  });

  it('never moves a hero onto another unit, and walks further in a suit', () => {
    const s = rules.init(1);
    const taken = new Set([...s.heroes.map((h) => h.tile!), s.monster.tile!]);
    for (const i of legalInputs(s, gridDuo)) if (i.act === 'move') expect(taken.has(i.to)).toBe(false);
    const unsuited = movesFor(gridDuo, s, s.heroes[0]!).length;
    const suited = rules.step(rules.step(s, { hero: 0, act: 'morph' }), { hero: 0, act: 'play' });
    const again = rules.step(rules.step(suited, { hero: 1, act: 'play' }), { hero: 1, act: 'play' });
    expect(again.round).toBeGreaterThan(s.round);
    expect(movesFor(gridDuo, again, again.heroes[0]!).length).toBeGreaterThan(unsuited);
  });

  it('only patches up an ally within reach', () => {
    const s = rules.init(1);
    const hurt: BattleState = { ...s, heroes: s.heroes.map((h) => ({ ...h, hp: 10 })) };
    const far = walksFor(gridDuo, hurt, hurt.heroes[1]!).walk.reduce((a, t) => (distance(t, hurt.heroes[0]!.tile!) > distance(a, hurt.heroes[0]!.tile!) ? t : a));
    const apart = rules.step(hurt, { hero: 1, act: 'move', to: far });
    const heals = legalInputs(apart, gridDuo).filter((i) => i.act === 'heal');
    expect(distance(apart.heroes[0]!.tile!, apart.heroes[1]!.tile!)).toBeGreaterThan(2);
    expect(heals.map((i) => (i as { target: number }).target)).toEqual([1]);
  });

  it('gives a hero who runs in a tile of their own', () => {
    let s = battleRules(gridPilot).init(3);
    while (s.round < 4) s = battleRules(gridPilot).step(s, { hero: 0, act: 'play' });
    const blue = s.heroes.find((h) => colourIndex(h) === 1)!;
    expect(blue.tile).toBeDefined();
    expect(blue.tile).not.toBe(s.heroes[0]!.tile);
  });

  it('plays to the end from any legal inputs, the same way every time', () => {
    for (const seed of [1, 2, 3, 4]) {
      const a = randomPlay(gridDuo, seed);
      expect(a.outcome).not.toBe('ongoing');
      expect(hashState(randomPlay(gridDuo, seed))).toBe(hashState(a));
    }
  });

  it('refuses a move to a tile the hero cannot reach', () => {
    const s = rules.init(1);
    const bad: BattleInput = { hero: 0, act: 'move', to: s.monster.tile! };
    expect(() => rules.step(s, bad)).toThrow(IllegalInput);
  });
});

describe('facing, height and hit chances', () => {
  /** A duo state with Red at `red` (and suited when asked), the monster facing `facing`. */
  const placed = (red: number, facing: number, morphed = false, seed = 1): BattleState => {
    const s = rules.init(seed);
    return { ...s, monster: { ...s.monster, facing }, heroes: s.heroes.map((h, i) => (i === 0 ? { ...h, tile: red, morphed } : h)) };
  };
  const m = SETS.stage4!.monsterStart;
  const below = m + 6;
  const above = m - 6;
  const left = m - 1;

  it('reads front, side and back from the way the monster faces', () => {
    expect(angleTo(placed(below, 2), placed(below, 2).heroes[0]!)).toBe('front');
    expect(angleTo(placed(left, 2), placed(left, 2).heroes[0]!)).toBe('side');
    expect(angleTo(placed(above, 2), placed(above, 2).heroes[0]!)).toBe('back');
  });

  it('gives strikes 70 % unsuited and 85 % suited from the front, more from the side and behind, capped at 95', () => {
    const c = (t: number, morphed: boolean) => hitChance(gridDuo, placed(t, 2, morphed), placed(t, 2, morphed).heroes[0]!, 'strike');
    expect(c(below, false)).toBe(70);
    expect(c(below, true)).toBe(85);
    expect(c(left, false)).toBe(85);
    expect(c(above, false)).toBe(95);
    expect(c(above, true)).toBe(95);
    expect(hitChance(gridDuo, placed(below, 2), placed(below, 2).heroes[0]!, 'finale')).toBe(100);
  });

  it('adds 10 % a level of higher ground and takes 10 % when the monster stands higher', () => {
    const high: FightDef = { ...gridDuo, id: 'grid-high', set: 'lobby' };
    const r = battleRules(high);
    const s0 = r.init(1);
    const mon = s0.monster.tile!;
    const onDesk = tileAt(2, 2);
    const s = { ...s0, monster: { ...s0.monster, tile: tileAt(2, 1), facing: 2 }, heroes: s0.heroes.map((h, i) => (i === 0 ? { ...h, tile: onDesk } : h)) };
    expect(mon).toBeDefined();
    expect(heightOver(high, s, s.heroes[0]!)).toBe(1);
    expect(hitChance(high, s, s.heroes[0]!, 'strike')).toBe(80);
    const up = { ...s, monster: { ...s.monster, tile: tileAt(2, 0) }, heroes: s.heroes.map((h, i) => (i === 0 ? { ...h, tile: tileAt(2, 1) } : h)) };
    expect(heightOver(high, up, up.heroes[0]!)).toBe(-2);
    expect(hitChance(high, up, up.heroes[0]!, 'strike')).toBe(60);
  });

  it('hits a quarter harder from the side and half again from behind', () => {
    expect(flankDamage(8, 'front')).toBe(8);
    expect(flankDamage(8, 'side')).toBe(10);
    expect(flankDamage(8, 'back')).toBe(12);
  });

  it('turns the monster toward whoever struck it, hit or miss, and pays for a hit from behind', () => {
    let backs = 0;
    let misses = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const s = placed(above, 2, true, seed);
      const after = rules.step(s, { hero: 0, act: 'strike' });
      expect(after.monster.facing).toBe(0);
      if (after.events.some((e) => e.e === 'miss')) misses += 1;
      if (after.events.some((e) => e.e === 'flank' && e.angle === 'back')) {
        backs += 1;
        expect(after.events.some((e) => e.e === 'ratings' && e.why === 'flank')).toBe(true);
      }
    }
    expect(backs).toBeGreaterThan(30);
    expect(misses).toBeGreaterThan(0);
  });

  it('misses about as often as the chance says, from a fixed seed every time', () => {
    let hits = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const after = rules.step(placed(below, 2, false, seed), { hero: 0, act: 'strike' });
      if (after.events.some((e) => e.e === 'strike')) hits += 1;
    }
    expect(hits).toBeGreaterThan(400 * 0.6);
    expect(hits).toBeLessThan(400 * 0.8);
    const a = rules.step(placed(below, 2, false, 7), { hero: 0, act: 'strike' });
    const b = rules.step(placed(below, 2, false, 7), { hero: 0, act: 'strike' });
    expect(hashState(a)).toBe(hashState(b));
  });
});

describe('shown targets', () => {
  const dmgTo = (s: BattleState, hero: number) =>
    s.events.filter((e) => e.e === 'monster-hit' && e.target === hero).reduce((n, e) => n + (e as { dmg: number }).dmg, 0);
  /** Ends the round with both heroes doing `act` where they stand. */
  const endRound = (s: BattleState, act: 'play' | 'guard' = 'play'): BattleState =>
    rules.step(rules.step(rules.step(rules.step(s, { hero: 0, act }), { hero: 0, act: 'play' }), { hero: 1, act }), { hero: 1, act: 'play' });

  it('marks one aim per attack before the round starts, each over a hero', () => {
    const s = rules.init(5);
    expect(s.monster.aims).toHaveLength(FIGHTS.duo!.monster.attacks);
    const heroTiles = s.heroes.map((h) => h.tile!);
    for (const aim of s.monster.aims!) expect(aim.some((t) => heroTiles.includes(t))).toBe(true);
  });

  it('hits only the heroes standing on an aimed tile', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = rules.init(seed);
      const after = endRound(s);
      s.heroes.forEach((h, i) => {
        const aimed = s.monster.aims!.some((a) => a.includes(h.tile!));
        expect(dmgTo(after, i) > 0).toBe(aimed);
      });
    }
  });

  it('halves the hit on a hero who braced', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = rules.init(seed);
      const open = dmgTo(endRound(s, 'play'), 0);
      const braced = dmgTo(endRound(s, 'guard'), 0);
      if (open > 0) expect(braced).toBe(Math.max(1, open >> 1));
    }
  });

  it('spares a hero who steps out of an aimed tile (a dodge pays nothing since R8.7: it is its own reward)', () => {
    let checked = 0;
    for (let seed = 1; seed <= 30 && checked < 5; seed++) {
      const s = rules.init(seed);
      const red = s.heroes[0]!;
      if (!s.monster.aims!.some((a) => a.includes(red.tile!))) continue;
      const safe = walksFor(gridDuo, s, red).walk.find((t) => !s.monster.aims!.some((a) => a.includes(t)));
      if (safe === undefined) continue;
      const moved = rules.step(s, { hero: 0, act: 'move', to: safe });
      expect(moved.events.some((e) => e.e === 'ratings')).toBe(false);
      const after = [{ hero: 0, act: 'play' }, { hero: 1, act: 'play' }, { hero: 1, act: 'play' }].reduce((st, i) => rules.step(st, i as BattleInput), moved);
      if (!s.monster.aims!.some((a) => a.includes(safe)) && after.monster.distractedBy === -1) expect(dmgTo(after, 0)).toBe(0);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('walks the monster toward the nearest hero after it attacks, and aims again', () => {
    const s = rules.init(2);
    const before = Math.min(...s.heroes.map((h) => distance(h.tile!, s.monster.tile!)));
    const after = endRound(s);
    const now = Math.min(...after.heroes.map((h) => distance(h.tile!, after.monster.tile!)));
    expect(now).toBeLessThan(before);
    expect(after.events.some((e) => e.e === 'stalk')).toBe(true);
    expect(after.monster.aims).toHaveLength(FIGHTS.duo!.monster.attacks);
  });

  it('sends the first aim at a hero who drew its eye, wherever they stand', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const s = rules.init(seed);
      const after = [{ hero: 1, act: 'distract' }, { hero: 1, act: 'play' }, { hero: 0, act: 'play' }, { hero: 0, act: 'play' }].reduce((st, i) => rules.step(st, i as BattleInput), s);
      expect(dmgTo(after, 1)).toBeGreaterThan(0);
      if (!s.monster.aims!.slice(1).some((a) => a.includes(s.heroes[0]!.tile!))) expect(dmgTo(after, 0)).toBe(0);
    }
  });
});

describe('mixes, the finale and team attacks on the board', () => {
  const gridFull: FightDef = { ...FIGHTS.full!, id: 'grid-full', set: 'stage4' };
  const fullRules = battleRules(gridFull);
  const m = SETS.stage4!.monsterStart;
  /** A state with every hero suited at the given tiles (red first). */
  const suited = (r: ReturnType<typeof battleRules>, tiles: number[], seed = 1): BattleState => {
    const s = r.init(seed);
    return { ...s, meter: 100, heroes: s.heroes.map((h, i) => ({ ...h, morphed: true, tile: tiles[i]! })) };
  };

  it('offers Violet Lance only with both heroes within 2 steps of the monster', () => {
    const near = suited(rules, [m + 6, m - 1]);
    expect(legalInputs(near, gridDuo).some((i) => i.act === 'mix')).toBe(true);
    const far = suited(rules, [m + 6, m + 18]);
    expect(legalInputs(far, gridDuo).some((i) => i.act === 'mix')).toBe(false);
  });

  it('offers a support mix only with the pair close together, wherever the monster is', () => {
    const r = battleRules({ ...FIGHTS.trio!, id: 'grid-trio', set: 'stage4' });
    const together = suited(r, [tileAt(0, 5), tileAt(1, 5), tileAt(2, 5)]);
    const ids = legalInputs(together).filter((i) => i.act === 'mix' && i.hero === 1 && i.partner === 2);
    expect(ids).toHaveLength(1);
    const apart = suited(r, [tileAt(0, 5), tileAt(0, 3), tileAt(5, 5)]);
    expect(legalInputs(apart).some((i) => i.act === 'mix' && i.hero === 1 && i.partner === 2)).toBe(false);
  });

  it('rolls an aimed mix to hit: a miss wastes both turns and pays nothing', () => {
    let misses = 0;
    for (let seed = 1; seed <= 200; seed++) {
      const s = suited(rules, [m + 6, m + 12], seed);
      const after = rules.step(s, { hero: 0, act: 'mix', partner: 1 });
      if (after.events.some((e) => e.e === 'miss')) {
        misses += 1;
        expect(after.monster.hp).toBe(s.monster.hp);
        expect(after.mixesUsed).toEqual([]);
      }
    }
    expect(misses).toBeGreaterThan(5);
    expect(misses).toBeLessThan(40);
  });

  it('opens the finale only with all five within 2 steps of the lead', () => {
    const close = [m + 6, m + 5, m + 7, m + 11, m + 13];
    const s = { ...suited(fullRules, close), monster: { ...suited(fullRules, close).monster, hp: 40 } };
    expect(legalInputs(s, gridFull).some((i) => i.act === 'finale')).toBe(true);
    const spread = [m + 6, m + 5, m + 7, m + 11, tileAt(5, 5)];
    const t = { ...suited(fullRules, spread), monster: { ...suited(fullRules, spread).monster, hp: 40 } };
    expect(legalInputs(t, gridFull).some((i) => i.act === 'finale')).toBe(false);
  });

  it('lets an ally next to the striker join in about 30 % of the time, for half damage and a rating', () => {
    let joins = 0;
    let lands = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const s = suited(rules, [m + 6, m + 12], seed);
      const after = rules.step(s, { hero: 0, act: 'strike' });
      const strike = after.events.find((e) => e.e === 'strike') as { dmg: number } | undefined;
      if (!strike) continue;
      lands += 1;
      const team = after.events.find((e) => e.e === 'team') as { dmg: number; hero: number } | undefined;
      if (team) {
        joins += 1;
        expect(team.hero).toBe(1);
        expect(after.events.some((e) => e.e === 'ratings' && e.why === 'team')).toBe(true);
      }
    }
    expect(joins / lands).toBeGreaterThan(0.2);
    expect(joins / lands).toBeLessThan(0.4);
  });

  it('never has a hero who is not next to the striker join in', () => {
    for (let seed = 1; seed <= 50; seed++) {
      const after = rules.step(suited(rules, [m + 6, tileAt(0, 5)], seed), { hero: 0, act: 'strike' });
      expect(after.events.some((e) => e.e === 'team')).toBe(false);
    }
  });
});

describe('Greyling squads', () => {
  const squadDuo: FightDef = { ...FIGHTS.duo!, id: 'grid-squads', set: 'stage4', squads: [4, 9] };
  const r = battleRules(squadDuo);
  const sq = (s: BattleState, k: number) => s.squads![k]!;
  /** Red, suited, right next to squad 0 at the tile `side` of it (south when 2). */
  const besideSquad = (seed: number, at: (q: number) => number, morphed = true): BattleState => {
    const s = r.init(seed);
    return { ...s, heroes: s.heroes.map((h, i) => (i === 0 ? { ...h, morphed, tile: at(sq(s, 0).tile) } : h)) };
  };

  it('puts each squad on its mark with three bodies named from the season roster', () => {
    const s = r.init(1);
    expect(s.squads!.map((q) => q.tile)).toEqual([...SETS.stage4!.squadStart]);
    expect(sq(s, 0).bodies.map((b) => b.id)).toEqual([12, 13, 14]);
    expect(sq(s, 1).bodies.map((b) => b.id)).toEqual([27, 28, 29]);
    expect(s.squads!.every((q) => q.bodies.every((b) => b.fate === 'standing'))).toBe(true);
  });

  it('lets a hero next to a squad strike it, and the front body takes it', () => {
    const s = besideSquad(1, (t) => t + 1);
    const legal = legalInputs(s, squadDuo);
    expect(legal.some((i) => i.act === 'strike' && i.hero === 0 && i.target === 1)).toBe(true);
    const after = r.step(s, { hero: 0, act: 'strike', target: 1 });
    const hit = after.events.find((e) => e.e === 'squad-hit') as { body: number; dmg: number };
    expect(hit.body).toBe(12);
    expect(sq(after, 0).bodies[0]!.hp).toBe(sq(s, 0).bodies[0]!.hp - hit.dmg);
  });

  it('reaches a body at the back from higher ground', () => {
    const s = besideSquad(1, (t) => t + 6);
    const after = r.step(s, { hero: 0, act: 'strike', target: 1 });
    expect((after.events.find((e) => e.e === 'squad-hit') as { body: number }).body).toBe(14);
  });

  it('reaches a body at the back from behind the squad', () => {
    const s = besideSquad(1, (t) => t - 6);
    expect(sq(s, 0).facing).toBe(2);
    const after = r.step(s, { hero: 0, act: 'strike', target: 1 });
    expect((after.events.find((e) => e.e === 'squad-hit') as { body: number }).body).toBe(14);
  });

  it('downs a body at 0 HP, beats the squad when all three are down, and only then lets a strike finish one', () => {
    let s = besideSquad(1, (t) => t + 6);
    s = { ...s, squads: s.squads!.map((q, k) => (k === 0 ? { ...q, bodies: q.bodies.map((b) => ({ ...b, hp: 1 })) } : q)) };
    const play = (st: BattleState): BattleState => (st.heroes[1]!.acted || st.heroes[1]!.down ? st : play(r.step(st, { hero: 1, act: 'play' })));
    for (let k = 0; k < 3; k++) {
      s = r.step(s, { hero: 0, act: 'strike', target: 1 });
      if (!s.heroes[0]!.acted && sq(s, 0).bodies.some((b) => b.fate === 'standing')) s = r.step(s, { hero: 0, act: 'play' });
      else if (!s.heroes[0]!.acted) s = r.step(s, { hero: 0, act: 'guard' });
      s = play(s);
    }
    expect(sq(s, 0).bodies.every((b) => b.fate === 'downed')).toBe(true);
    const finish = legalInputs(s, squadDuo).find((i) => i.act === 'strike' && i.hero === 0 && i.target === 1);
    if (finish && !s.heroes[0]!.down) {
      const after = r.step(s, finish);
      expect(sq(after, 0).bodies.filter((b) => b.fate === 'destroyed')).toHaveLength(1);
      expect(after.events.some((e) => e.e === 'ratings' && e.why === 'finish')).toBe(true);
    }
  });

  it('hits a hero next to it once per body standing, and walks toward the far ones, draining the floor', () => {
    const s = besideSquad(3, (t) => t + 6, false);
    const after = [0, 0, 1, 1].reduce((st, hero) => r.step(st, { hero, act: 'play' }), s);
    const attack = after.events.find((e) => e.e === 'squad-attack' && e.squad === 0) as { dmg: number; target: number };
    expect(attack.target).toBe(0);
    expect(attack.dmg).toBeGreaterThanOrEqual(3);
    expect(attack.dmg).toBeLessThanOrEqual(6);
    const walk = after.events.find((e) => e.e === 'squad-move' && e.squad === 1) as { from: number };
    expect(walk).toBeDefined();
    expect(after.grey).toContain(walk.from);
  });

  it('never lets a hero walk onto a squad', () => {
    const s = r.init(1);
    for (const i of legalInputs(s, squadDuo)) if (i.act === 'move') expect(s.squads!.map((q) => q.tile)).not.toContain(i.to);
  });

  it('plays to the end from any legal inputs, the same way every time', () => {
    for (const seed of [1, 2, 3]) {
      const a = randomPlay(squadDuo, seed);
      expect(hashState(randomPlay(squadDuo, seed))).toBe(hashState(a));
    }
  });
});
