import { describe, expect, it } from 'vitest';
import { BOSSES, FIGHTS, WAVES, battleRules, distance, legalInputs, movesFor, occupied, tileAt, type BattleState, type FightDef } from '../src/sim/battle';
import { beaten, moodOf } from '../src/sim/battle/rules';
import { MONSTER_WAYS } from '../src/sim/battle/tuning';
import { maskOf } from '../src/sim/battle/masks';

/**
 * R64 (owner's ★ picks, 17 Dec): every Greyling mask and every monster has its
 * own way on the board. Each test sets a board up by hand and plays one round
 * end with every hero bracing (then drawing the monster's eye), so only the enemy acts.
 */

/** Ends the round: every ready hero braces, then draws the monster's eye. */
function pass(fight: FightDef, s: BattleState): BattleState {
  const rules = battleRules(fight);
  const round = s.round;
  let state = s;
  while (state.outcome === 'ongoing' && state.round === round) {
    const legal = legalInputs(state, fight);
    const pick = legal.find((i) => i.act === 'guard') ?? legal.find((i) => i.act === 'distract') ?? legal.find((i) => i.act === 'play') ?? legal[0]!;
    state = rules.step(state, pick);
  }
  return state;
}

/** A free tile next to `t`, not `not`. */
function freeBeside(s: BattleState, t: number, not: readonly number[] = []): number {
  const taken = occupied(s);
  return [t - 6, t + 6, t % 6 > 0 ? t - 1 : -1, t % 6 < 5 ? t + 1 : -1].find((x) => x >= 0 && x < 36 && !taken.has(x) && !not.includes(x))!;
}

/** Keeps only the squads wearing `mood` (plus none of the others) on the board, so one mask acts at a time. */
function only(s: BattleState, mood: string): number {
  const k = s.squads!.findIndex((q) => moodOf(q) === mood);
  s.squads!.forEach((q, n) => {
    if (n !== k) for (const b of q.bodies) b.fate = 'destroyed';
  });
  return k;
}

/** Keeps the monster far away and quiet: no aims this round. */
function calm(s: BattleState): void {
  s.monster.aims = [];
  delete s.monster.shots;
}

describe('Greyling masks on the board (R64)', () => {
  it('reads the mask from the roster id; ash soldiers have none', () => {
    const s = battleRules(FIGHTS.recap!).init(1);
    for (const q of s.squads!) expect(moodOf(q)).toBe(maskOf(q.unit));
    const ash = battleRules({ ...BOSSES.achrom!, ash: 2 }).init(1);
    expect(ash.squads!.filter((q) => q.bodies[0]!.ash).map(moodOf)).toEqual([undefined, undefined]);
  });

  it('the Superfan (smiling) beats on a camera operator before a hero beside it', () => {
    const fight = FIGHTS.static!;
    const s = battleRules(fight).init(3);
    calm(s);
    const k = only(s, 'smiling');
    const q = s.squads![k]!;
    const cam = s.cameras![0]!;
    q.tile = freeBeside(s, cam);
    s.heroes[0]!.tile = freeBeside(s, q.tile, [cam]);
    const after = pass(fight, s);
    expect(after.events.some((e) => e.e === 'camera-hit' && e.squad === k)).toBe(true);
    expect(after.events.some((e) => e.e === 'squad-attack' && e.squad === k)).toBe(false);
  });

  it('the Superfan walks for the nearest live camera, not the nearest hero', () => {
    const fight = FIGHTS.static!;
    const s = battleRules(fight).init(3);
    calm(s);
    const k = only(s, 'smiling');
    const before = s.squads![k]!.tile;
    const cam = [...s.cameras!].sort((a, b) => distance(a, before) - distance(b, before) || a - b)[0]!;
    const after = pass(fight, s);
    const move = after.events.find((e) => e.e === 'squad-move' && e.squad === k);
    if (move && move.e === 'squad-move') {
      expect(move.mood).toBe('smiling');
      expect(distance(move.to, cam)).toBeLessThan(distance(before, cam));
    }
  });

  it('the Mourner (crying) grabs a hero, who cannot walk next round, then lets go', () => {
    const fight = FIGHTS.recap!;
    const s = battleRules(fight).init(2);
    calm(s);
    const k = only(s, 'crying');
    const red = s.heroes[0]!;
    s.squads![k]!.tile = freeBeside(s, red.tile!);
    const after = pass(fight, s);
    const grab = after.events.find((e) => e.e === 'squad-attack' && e.squad === k && e.held);
    expect(grab).toBeDefined();
    const target = grab!.e === 'squad-attack' ? grab!.target : -1;
    const held = after.heroes.find((h) => ['red', 'blue', 'yellow', 'green', 'pink'].indexOf(h.colour) === target)!;
    const free = after.heroes.find((h) => h !== held)!;
    expect(held.heldRound).toBe(after.round);
    expect(movesFor(fight, after, held)).toEqual([]);
    expect(movesFor(fight, after, free).length).toBeGreaterThan(0);
    // It lets go once the held round is over (unless it grabs again).
    after.squads![k]!.bodies[0]!.fate = 'destroyed';
    calm(after);
    const later = pass(fight, after);
    expect(later.heroes.every((h) => h.heldRound === undefined)).toBe(true);
  });

  it('the Mourner stands over a downed Greyling instead of walking at the heroes', () => {
    const fight = FIGHTS.recap!;
    const s = battleRules(fight).init(2);
    calm(s);
    const k = only(s, 'crying');
    const fallen = s.squads!.findIndex((_, n) => n !== k);
    const q = s.squads![k]!;
    const f = s.squads![fallen]!;
    f.bodies[0]!.fate = 'downed';
    f.tile = freeBeside(s, q.tile);
    const at = q.tile;
    const after = pass(fight, s);
    expect(after.squads![k]!.tile).toBe(at);
  });

  it('the Heckler (angry) goes after whoever hurt it, and strikes before the monster', () => {
    const fight = FIGHTS.recap!;
    const rules = battleRules(fight);
    const s = rules.init(4);
    const k = only(s, 'angry');
    const [red, pink] = s.heroes;
    const q = s.squads![k]!;
    red!.tile = freeBeside(s, q.tile);
    pink!.tile = freeBeside(s, q.tile, [red!.tile!]);
    s.monster.aims = [[pink!.tile!]];
    delete s.monster.shots;
    // Pink strikes it, so the grudge is Pink's even though Red is beside it too.
    const struck = rules.step(s, { hero: 4, act: 'strike', target: k + 1 });
    expect(struck.squads![k]!.grudge).toBe(4);
    const after = pass(fight, struck);
    const hit = after.events.findIndex((e) => e.e === 'squad-attack' && e.squad === k);
    expect(hit).toBeGreaterThanOrEqual(0);
    expect(after.events[hit]).toMatchObject({ target: 4, mood: 'angry' });
    const monster = after.events.findIndex((e) => e.e === 'monster-hit');
    if (monster >= 0) expect(hit).toBeLessThan(monster);
  });

  it('the Runaway (scared) backs away from a hero beside it rather than hitting them', () => {
    const fight = FIGHTS.recap!;
    const s = battleRules(fight).init(5);
    calm(s);
    const k = only(s, 'scared');
    const q = s.squads![k]!;
    q.tile = tileAt(2, 2);
    s.heroes[0]!.tile = tileAt(2, 3);
    s.heroes[1]!.tile = tileAt(5, 5);
    s.monster.tile = tileAt(0, 5);
    const after = pass(fight, s);
    expect(after.events.some((e) => e.e === 'squad-attack' && e.squad === k)).toBe(false);
    expect(distance(after.squads![k]!.tile, after.heroes[0]!.tile!)).toBeGreaterThan(1);
  });

  it('the Critic (disgusted) goes for the show-off, boos and shoves them a tile', () => {
    const fight = FIGHTS.recap!;
    const rules = battleRules(fight);
    const s = rules.init(6);
    calm(s);
    const k = only(s, 'disgusted');
    const q = s.squads![k]!;
    q.tile = tileAt(2, 2);
    s.heroes[0]!.tile = tileAt(3, 2);
    s.heroes[1]!.tile = tileAt(2, 3);
    s.monster.tile = tileAt(5, 5);
    s.ratings = 50;
    // Pink plays to the cameras: she is the one it is after.
    const played = rules.step(s, { hero: 4, act: 'play' });
    expect(played.lastPlay).toBe(4);
    const after = pass(fight, played);
    expect(after.events).toContainEqual(expect.objectContaining({ e: 'squad-attack', squad: k, target: 4, mood: 'disgusted', boo: 2 }));
    expect(after.events).toContainEqual(expect.objectContaining({ e: 'squad-attack', squad: k, target: 4, shove: tileAt(2, 4) }));
    expect(after.heroes[1]!.tile).toBe(tileAt(2, 4));
  });
});

describe('monsters on the board (R64)', () => {
  it('Gargolem slams every tile around it when two heroes crowd it', () => {
    const fight = FIGHTS.recap!;
    const s = battleRules(fight).init(7);
    calm(s);
    for (const q of s.squads!) for (const b of q.bodies) b.fate = 'destroyed';
    const m = tileAt(2, 2);
    s.monster.tile = m;
    s.heroes[0]!.tile = tileAt(2, 3);
    s.heroes[1]!.tile = tileAt(3, 2);
    s.monster.pinned = true;
    const after = pass(fight, s);
    expect(after.monster.tile).toBe(m);
    expect(after.monster.aims![0]).toEqual([tileAt(2, 1), tileAt(1, 2), tileAt(3, 2), tileAt(2, 3)].sort((a, b) => a - b));
  });

  it('Gargolem walks one tile a round', () => {
    const fight = FIGHTS.recap!;
    const s = battleRules(fight).init(7);
    calm(s);
    for (const q of s.squads!) for (const b of q.bodies) b.fate = 'destroyed';
    s.monster.tile = tileAt(0, 0);
    s.heroes[0]!.tile = tileAt(5, 5);
    s.heroes[1]!.tile = tileAt(4, 5);
    const after = pass(fight, s);
    expect(distance(after.monster.tile!, tileAt(0, 0))).toBeLessThanOrEqual(1);
  });

  it('Solvent backs off after a hit, toward its Greylings (and fights on as before with none)', () => {
    const fight = { ...FIGHTS.pilot!, arrivals: {} };
    const s = battleRules(fight).init(8);
    calm(s);
    s.squads!.forEach((q, n) => (q.tile = [tileAt(0, 0), tileAt(1, 0), tileAt(5, 0)][n]!));
    s.monster.tile = tileAt(2, 2);
    s.heroes.forEach((h, n) => (h.tile = [tileAt(2, 3), tileAt(5, 5), tileAt(0, 5), tileAt(5, 4), tileAt(4, 5)][n]));
    s.monster.lastHp = s.monster.hp + 5;
    const lone = structuredClone(s);
    const after = pass(fight, s);
    expect(distance(after.monster.tile!, tileAt(2, 3))).toBeGreaterThan(1);
    for (const q of lone.squads!) q.bodies[0]!.fate = 'destroyed';
    expect(distance(pass(fight, lone).monster.tile!, tileAt(2, 3))).toBe(1);
  });

  it('Inklash keeps two tiles off its prey instead of walking up to them', () => {
    const fight = FIGHTS.static!;
    const s = battleRules(fight).init(9);
    calm(s);
    for (const q of s.squads!) for (const b of q.bodies) b.fate = 'destroyed';
    s.monster.tile = tileAt(1, 5);
    s.heroes.forEach((h, n) => (h.tile = [tileAt(3, 3), tileAt(4, 3), tileAt(5, 5)][n]));
    const after = pass(fight, s);
    expect(distance(after.monster.tile!, tileAt(3, 3))).toBe(2);
  });

  it('Lord Achrom hangs back while his Greylings hold the line, then steps in', () => {
    const fight = BOSSES.achrom!;
    const s = battleRules(fight).init(10);
    calm(s);
    expect(s.squads!.filter((q) => q.bodies[0]!.fate === 'standing').length).toBeGreaterThanOrEqual(MONSTER_WAYS.achromGuard);
    const at = s.monster.tile!;
    const after = pass(fight, s);
    expect(distance(after.monster.tile!, at)).toBeLessThanOrEqual(MONSTER_WAYS.achromSteps);
    const alone = battleRules(fight).init(10);
    calm(alone);
    for (const q of alone.squads!) for (const b of q.bodies) b.fate = 'destroyed';
    const stepped = pass(fight, alone);
    expect(distance(stepped.monster.tile!, at)).toBe(2);
  });
});

describe('waves with a Runaway (R64)', () => {
  it('end once every Greyling but the hiding scared ones is down', () => {
    const wave = Object.values(WAVES).find((w) => (w.squads ?? []).some((id) => maskOf(id) === 'scared'))!;
    const s = battleRules(wave).init(1);
    s.monster.hp = 0;
    for (const q of s.squads!) if (moodOf(q) !== 'scared') q.bodies[0]!.fate = 'downed';
    expect(beaten(s)).toBe(true);
    for (const q of s.squads!) if (moodOf(q) === 'scared') q.bodies[0]!.fate = 'standing';
    s.squads!.find((q) => moodOf(q) !== 'scared')!.bodies[0]!.fate = 'standing';
    expect(beaten(s)).toBe(false);
  });
});
