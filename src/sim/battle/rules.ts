import { IllegalInput, type Rules } from '../core';
import { nextInt, seedRng } from '../rng';
import { onReel, roundEndGimmick } from './gimmicks';
import { SETS, angleOf, distance, facingToward, greylingStarts, neighbours, onBoard, panelOf, pathTo, reachable, stepFrom, stepToward, tileAt, tileX, tileY, type Facing, type StageSet } from './grid';
import { mixFor, type MixDef } from './mixes';
import { JOB_TUNING, hasSkill, jobOf } from './jobs';
import { addRatings, battleScore, laughTrackGimmick, rateAction, watchComeback, winBonuses } from './ratings';
import { ACHROM, ASH, AUDIENCE_FLAIR_BONUS, AUDIENCE_HIT, BATTLE_VERSION, CAMERA, COVER_CREW, GRID, PUSH, BLASTER, OVERWATCH, COVER, SQUAD_THROW, GRID_RATINGS, MIX, PANELS, RATINGS, SHARDS, SQUAD, THROW, TUNING, WEAPON, WEAPONS, WEAPON_OF, MOODS, MONSTER_WAYS, type WeaponId } from './tuning';
import { maskOf, type Mask } from './masks';
import {
  COLOURS,
  type BattleEvent,
  type BattleInput,
  type BattleState,
  type Blow,
  type Colour,
  type FightDef,
  type HeroState,
  type MixId,
  type SquadState,
} from './types';

/**
 * The turn-based battle. Each round every standing hero acts once, in the
 * order the player picks, then the monster acts. One input names the hero and
 * their action. Pure and integer-only.
 */
export function battleRules(fight: FightDef): Rules<BattleState, BattleInput> {
  registerFight(fight);
  return {
    id: `battle-${fight.id}`,
    version: BATTLE_VERSION,
    init: (seed) => initBattle(fight, seed),
    step: (state, input) => stepBattle(fight, state, input),
    isOver: (state) => state.outcome !== 'ongoing',
    score: battleScore,
  };
}

/**
 * `suited` (R33): the heroes who start this fight in their suits, because they were suited when the episode's last
 * fight was won. A suit comes off only when the fight does it (a suit break, a monster's move, a hazard), never between fights.
 */
export function initBattle(fight: FightDef, seed: number, suited: readonly Colour[] = [], carried: Partial<Record<Colour, number>> = {}): BattleState {
  registerFight(fight);
  const late = fight.heroes.filter((c) => (fight.arrivals?.[c] ?? 1) > 1 && suited.includes(c));
  const state: BattleState = {
    fight: fight.id,
    round: 1,
    meter: TUNING.meterStart,
    ratings: 0,
    roundRatings: 0,
    comeback: false,
    mixesUsed: [],
    lastMix: '',
    lastMixRound: 0,
    ...(fight.monster.gimmick === 'recap' ? { recapReel: [], recapPoses: 0 } : {}),
    ...(fight.monster.gimmick === 'rerun' ? { reel: [...(fight.reel ?? [])], freshMixes: [], clips: 0 } : {}),
    heroes: fight.heroes.filter((c) => (fight.arrivals?.[c] ?? 1) <= 1).map((c) => carry({ ...newHero(c, fight), morphed: suited.includes(c) }, carried)),
    ...(late.length ? { arriveSuited: late } : {}),
    ...(fight.set ? { moving: -1 } : {}),
    monster: {
      id: fight.monster.id,
      hp: fight.monster.hp,
      maxHp: fight.monster.hp,
      distractedBy: -1,
      burn: 0,
      burnDmg: 0,
      stunned: false,
      shield: 0,
      exposed: false,
    },
    outcome: 'ongoing',
    events: [],
    rng: seedRng(seed),
  };
  const set = setOf(fight);
  if (set) {
    state.monster.tile = set.monsterStart;
    state.monster.facing = 2;
    state.monster.lastHp = state.monster.hp;
    state.cameras = set.cameras.slice(0, crewCount(fight));
    state.cameraHp = state.cameras.map(() => fight.cameraHp ?? CAMERA.hp);
    state.cameraMax = fight.cameraHp ?? CAMERA.hp;
    for (const h of state.heroes) h.tile = startTile(set, state, h.colour);
    if (fight.squads?.length) {
      // R49.3: every Greyling is its own unit: `squads` names their roster ids (0 to 212), one body each.
      // R50: Achrom's ash soldiers stand after them, ids past the roster.
      const ash = Math.max(0, Math.min(ASH.max, fight.ash ?? 0));
      const taken = new Set([...state.heroes.map((h) => h.tile!), ...(fight.shards ?? []), ...(fight.trapped ?? [])]);
      const starts = greylingStarts(set, fight.squads.length + ash, taken);
      state.squads = fight.squads.map((id, k) => ({
        unit: id,
        tile: starts[k]!,
        facing: 2,
        bodies: [{ id, hp: SQUAD.bodyHp, fate: 'standing' as const }],
      }));
      for (let k = 0; k < ash && starts[fight.squads.length + k] !== undefined; k++) {
        const id = ASH.firstId + k;
        state.squads.push({ unit: id, tile: starts[fight.squads.length + k]!, facing: 2, bodies: [{ id, hp: ASH.hp, fate: 'standing', ash: true }] });
      }
      state.grey = [];
    }
    if (fight.monster.id === 'laugh-track') state.wax = [];
    if (fight.shards?.length) state.shards = fight.shards.map((tile) => ({ tile, hp: SHARDS.hp }));
    if (fight.trapped?.length) state.trapped = fight.trapped.map((tile) => ({ tile, fate: 'waiting' as const }));
    takeAim(fight, state);
    if (fight.ambush) {
      // R18.2: caught at their hide, the Greylings have their backs to the crew.
      state.monster.facing = 0;
      for (const q of state.squads ?? []) q.facing = 0;
    }
  }
  return state;
}

/** R46.2: how many camera crews film this fight (1 to 4). */
export const crewCount = (fight: FightDef): number => Math.max(1, Math.min(4, fight.cameras ?? CAMERA.count));

/** R46.3: a hero comes into the fight with the HP they ended the episode's last fight on (never above full, never below `TUNING.suitBreakHp`). */
function carry(h: HeroState, carried: Partial<Record<Colour, number>>): HeroState {
  const hp = carried[h.colour];
  if (hp !== undefined) h.hp = Math.max(TUNING.suitBreakHp, Math.min(h.maxHp, hp));
  return h;
}

/** R49.3: a strike's target from here up is a violet shard (`SHARD_TARGET + k`); 1 up to it is Greyling `target - 1`. */
export const SHARD_TARGET = 20;

/** R49.3: a throw's `who` from here up is Greyling `who - GREYLING_WHO`; under it an ally's colour. */
export const GREYLING_WHO = 5;

/**
 * R49.3: whether the fight is won when the monster is down. In a Greyling
 * fight (no monster, only their ringleader) the floor has to be clear too:
 * every Greyling down, or gone. R64: a Runaway (Scared mask) still hiding does
 * not hold the floor; it ends the fight standing, avoided.
 */
export const beaten = (s: BattleState): boolean => s.monster.hp <= 0 && (s.monster.id !== 'extras' || !(s.squads ?? []).some((q) => squadUp(q) && moodOf(q) !== 'scared'));

/** R49.3: whether the monster is still on its feet (a downed ringleader waits for the floor to clear). */
export const monsterUp = (s: BattleState): boolean => s.monster.hp > 0;

/** R46.1: a heal's target that means the camera operator next to the healer. */
export const CREW_TARGET = 5;

/** The fight's stage set, or undefined for a fight with no board. */
export const setOf = (fight: FightDef): StageSet | undefined => (fight.set ? SETS[fight.set] : undefined);

/** Whether a state is a grid fight's (R8). */
export const onGrid = (s: BattleState): boolean => s.monster.tile !== undefined;

/** The tiles a unit cannot end a move on: every hero's and the monster's. */
export function occupied(s: BattleState): Set<number> {
  const out = new Set<number>();
  for (const h of s.heroes) if (h.tile !== undefined) out.add(h.tile);
  if (s.monster.tile !== undefined && monsterUp(s)) out.add(s.monster.tile);
  for (const q of s.squads ?? []) if (squadUp(q)) out.add(q.tile);
  for (const sh of s.shards ?? []) if (sh.hp > 0) out.add(sh.tile);
  for (const c of s.cameras ?? []) out.add(c);
  return out;
}

/** Whether a squad still has a body standing (a beaten squad lies where it fell, and no longer blocks). */
export const squadUp = (q: SquadState): boolean => q.bodies.some((b) => b.fate === 'standing');

/** Whether a beaten squad still has a downed body that a strike could finish. */
const finishable = (q: SquadState): boolean => !squadUp(q) && q.bodies.some((b) => b.fate === 'downed');

/** Whether a hero can strike this squad from where they stand: standing bodies, or downed ones to finish. */
export function canStrikeSquad(fight: FightDef, hero: HeroState, q: SquadState): boolean {
  if (!squadUp(q) && !finishable(q)) return false;
  return distance(hero.tile!, q.tile) <= strikeReach(fight, hero.tile!, q.tile);
}

/** A hero's start tile, or the nearest free tile to it (a hero running in finds their mark taken). */
function startTile(set: StageSet, s: BattleState, colour: Colour): number {
  const mark = set.heroStart[COLOURS.indexOf(colour)]!;
  const taken = occupied(s);
  if (!taken.has(mark)) return mark;
  let best = -1;
  for (let t = 0; t < set.heights.length; t++) {
    if (taken.has(t)) continue;
    if (best < 0 || distance(mark, t) < distance(mark, best)) best = t;
  }
  return best;
}

/** How far a hero walks in one move: further in a suit. */
export const moveRange = (hero: HeroState): number => (hero.morphed ? GRID.moveMorphed : GRID.moveUnmorphed);

/**
 * The tiles a ready hero may walk to now: through allies, never onto them, never
 * through the monster; wax stops a walk (R8.12). R40.3: a hero with both actions
 * left may also dash, up to twice as far, for both (see walksFor).
 */
export function movesFor(fight: FightDef, s: BattleState, hero: HeroState): number[] {
  const { walk, dash } = walksFor(fight, s, hero);
  return [...walk, ...dash].sort((a, b) => a - b);
}

/** R42 Tumble: how far a dash goes (twice a walk, a tile more with Tumble). */
export const dashRange = (fight: FightDef | undefined, hero: HeroState): number => 2 * moveRange(hero) + (hasSkill(fight, hero, 'tumble') ? JOB_TUNING.tumble : 0);

/** R40.3: the tiles in one walk (one action), and those only a dash reaches (both actions, XCOM's yellow move). */
export function walksFor(fight: FightDef, s: BattleState, hero: HeroState): { walk: number[]; dash: number[] } {
  const set = setOf(fight);
  if (!set || hero.tile === undefined || hero.acted || hero.down) return { walk: [], dash: [] };
  // R64: a hero the Crying mask grabbed cannot walk or dash this round.
  if (hero.heldRound === s.round) return { walk: [], dash: [] };
  const wax = new Set(s.wax ?? []);
  const allies = new Set(s.heroes.filter((h) => h !== hero && h.tile !== undefined).map((h) => h.tile!));
  const walk = reachable(set.heights, hero.tile, moveRange(hero), occupied(s), allies, wax);
  if (actionsLeft(hero) < GRID.actions) return { walk, dash: [] };
  const near = new Set(walk);
  const dash = reachable(set.heights, hero.tile, dashRange(fight, hero), occupied(s), allies, wax).filter((t) => !near.has(t));
  return { walk, dash };
}

/** R48: the way a hero would walk to `to` now, and whether it is a dash (both actions); null when `to` is not a move. For the board's path preview, never the rules. */
export function walkPath(fight: FightDef, s: BattleState, hero: HeroState, to: number): { tiles: number[]; dash: boolean } | null {
  const { walk, dash } = walksFor(fight, s, hero);
  const isDash = !walk.includes(to);
  if (isDash && !dash.includes(to)) return null;
  const set = setOf(fight)!;
  const allies = new Set(s.heroes.filter((h) => h !== hero && h.tile !== undefined).map((h) => h.tile!));
  const tiles = pathTo(set.heights, hero.tile!, to, isDash ? dashRange(fight, hero) : moveRange(hero), occupied(s), allies, new Set(s.wax ?? []));
  return tiles.length ? { tiles, dash: isDash } : null;
}

/** How far a strike reaches from one tile to another: one step, plus a step for each level the striker stands above the target. */
export function strikeReach(fight: FightDef, from: number, to: number): number {
  const h = setOf(fight)!.heights;
  return 1 + Math.max(0, h[from]! - h[to]!);
}

/** Where a hero stands relative to the way the monster faces. */
export const angleTo = (s: BattleState, hero: HeroState): 'front' | 'side' | 'back' =>
  angleOf(s.monster.tile!, s.monster.facing as Facing, hero.tile!);

/** Levels the hero stands above the monster (negative when below). */
export function heightOver(fight: FightDef, s: BattleState, hero: HeroState): number {
  const h = setOf(fight)!.heights;
  return h[hero.tile!]! - h[s.monster.tile!]!;
}

/**
 * The chance in percent that an attack by this hero lands (R8.3): strikes 85 in
 * a suit and 70 without, mixes 90, the finale always. From the side +15, from
 * behind +30; +10 a level of higher ground, -10 when the monster stands higher.
 * Always 100 off the grid.
 */
export function hitChance(fight: FightDef, s: BattleState, hero: HeroState, kind: 'strike' | 'mix' | 'finale'): number {
  if (!onGrid(s) || kind === 'finale') return 100;
  let c = kind === 'mix' ? GRID.mix : hero.morphed ? GRID.strikeMorphed : GRID.strikeUnmorphed;
  const angle = angleTo(s, hero);
  if (angle === 'side') c += GRID.sideChance;
  if (angle === 'back') c += GRID.backChance;
  const up = heightOver(fight, s, hero);
  c += up > 0 ? up * GRID.heightChance : up < 0 ? -GRID.heightChance : 0;
  return Math.max(GRID.chanceMin, Math.min(GRID.chanceMax, c));
}

/** R9.2: the colours the standing violet shards drain from the floor. */
export const drainedColours = (s: BattleState): number[] => (s.shards ?? []).filter((sh) => sh.hp > 0).map((sh) => panelOf(sh.tile));

/** R9.1: the colour a tile is lit now (0 red to 4 pink), or -1 when it is grey: drained by a Greyling squad, or its colour by a violet shard (R9.2). */
export function panelAt(s: BattleState, t: number): number {
  if (s.grey?.includes(t)) return -1;
  const c = panelOf(t);
  return drainedColours(s).includes(c) ? -1 : c;
}

/** R9.2: whether a hero can strike this shard: it stands, and the hero is in strike reach of it. */
export function canStrikeShard(fight: FightDef, hero: HeroState, sh: { tile: number; hp: number }): boolean {
  return sh.hp > 0 && distance(hero.tile!, sh.tile) <= strikeReach(fight, hero.tile!, sh.tile);
}

/**
 * R9.2: a hero strikes a violet shard. It always lands. At 0 HP it breaks, and
 * its colour comes back across the floor in a chain: squads' grey tiles of that
 * colour light up again, every Greyling standing on the colour takes the chain,
 * and so does the monster if it stands on it. Returns whether the chain finished the monster.
 */
function strikeShard(fight: FightDef, s: BattleState, hero: HeroState, k: number, raw: number): boolean {
  const sh = s.shards![k]!;
  const dmg = Math.min(sh.hp, raw);
  sh.hp -= dmg;
  s.events.push({ e: 'shard-hit', hero: colourIndex(hero), shard: k, dmg, left: sh.hp });
  rateAction(s, hero, RATINGS.strike);
  if (sh.hp > 0) return false;
  const colour = panelOf(sh.tile);
  const tiles = setOf(fight)!.heights.map((_, t) => t).filter((t) => panelOf(t) === colour);
  if (s.grey) s.grey = s.grey.filter((t) => panelOf(t) !== colour);
  const bodies: number[] = [];
  for (const q of s.squads ?? []) {
    if (!squadUp(q) || panelOf(q.tile) !== colour) continue;
    for (const b of q.bodies) {
      if (b.fate !== 'standing') continue;
      b.hp = Math.max(0, b.hp - SHARDS.chainBody);
      b.touched = true;
      if (b.hp === 0) b.fate = 'downed';
      bodies.push(b.id);
    }
  }
  const monster = panelOf(s.monster.tile!) === colour ? hitMonster(s, SHARDS.chainMonster) : 0;
  s.events.push({ e: 'shatter', shard: k, colour, tiles, bodies, monster });
  addRatings(s, SHARDS.chainRatings, 'chain');
  return beaten(s);
}

/** R9.1: how a hero's panel changes their strike: 'own' on their suit's colour, 'grey' on a grey tile, else 'plain'. */
export function panelFor(s: BattleState, hero: HeroState): 'own' | 'grey' | 'plain' {
  if (!onGrid(s) || hero.tile === undefined) return 'plain';
  const c = panelAt(s, hero.tile);
  return c < 0 ? 'grey' : c === suitOf(hero) ? 'own' : 'plain';
}

/** R9.1: a strike's damage from the hero's panel (and the cameras' point for their own colour). */
function panelDamage(s: BattleState, hero: HeroState, dmg: number): number {
  const p = panelFor(s, hero);
  if (p === 'own') {
    addRatings(s, PANELS.ownRatings, 'panel');
    return (dmg * PANELS.ownQuarters) >> 2;
  }
  return p === 'grey' ? Math.max(1, (dmg * PANELS.greyQuarters) >> 2) : dmg;
}

/** R8.11: Lord Achrom's mask takes a face-on blow: half the damage from the front. Any other monster takes it all. */
export function maskDamage(fight: FightDef, dmg: number, angle: 'front' | 'side' | 'back'): number {
  return fight.monster.gimmick === 'achrom' && angle === 'front' ? dmg >> ACHROM.frontShift : dmg;
}

/** Damage from the side or from behind (R8.2), in whole points. */
export function flankDamage(dmg: number, angle: 'front' | 'side' | 'back'): number {
  if (angle === 'side') return (dmg * GRID.sideQuarters) >> 2;
  if (angle === 'back') return (dmg * GRID.backQuarters) >> 2;
  return dmg;
}

/**
 * Rolls to hit for a grid attack, then turns the monster to face the attacker.
 * Returns the angle the attack came from, or null on a miss (a miss turns it too).
 */
function gridAttack(fight: FightDef, s: BattleState, hero: HeroState, kind: 'strike' | 'mix'): 'front' | 'side' | 'back' | null {
  const chance = hitChance(fight, s, hero, kind);
  const angle = angleTo(s, hero);
  const [r, rng] = nextInt(s.rng, 100);
  s.rng = rng;
  s.monster.facing = facingToward(s.monster.tile!, hero.tile!);
  if (r >= chance) {
    s.events.push({ e: 'miss', hero: colourIndex(hero) });
    return null;
  }
  if (angle !== 'front') {
    s.events.push({ e: 'flank', hero: colourIndex(hero), angle });
    addRatings(s, angle === 'back' ? GRID_RATINGS.back : GRID_RATINGS.side, 'flank');
    if (angle === 'back' && fight.monster.gimmick === 'achrom') addRatings(s, ACHROM.crackRatings, 'flank');
  }
  if (heightOver(fight, s, hero) > 0) addRatings(s, GRID_RATINGS.height, 'height');
  return angle;
}

/**
 * R8.5: a hero strikes a Greyling squad. A squad with bodies standing takes the
 * hit on its front body, unless the hero strikes from behind it or from higher
 * ground, which reaches a body at the back. A body at 0 HP is downed. A beaten
 * squad's downed bodies can be finished for the cameras: that Greyling is
 * destroyed and never comes home. Squads always take the hit (no roll), since
 * three bodies on one tile are hard to miss.
 */
function strikeSquad(fight: FightDef, s: BattleState, hero: HeroState, k: number, raw: number): void {
  const q = s.squads![k]!;
  const me = colourIndex(hero);
  if (!squadUp(q)) {
    const body = q.bodies.find((b) => b.fate === 'downed')!;
    body.fate = 'destroyed';
    body.cause = 'finish';
    body.hp = 0;
    s.events.push({ e: 'squad-hit', hero: me, squad: k, body: body.id, dmg: 0, fate: 'destroyed' });
    addRatings(s, GRID_RATINGS.finish, 'finish');
    return;
  }
  const standing = q.bodies.filter((b) => b.fate === 'standing');
  const h = setOf(fight)!.heights;
  const angle = angleOf(q.tile, q.facing as Facing, hero.tile!);
  const reachesBack = angle === 'back' || h[hero.tile!]! > h[q.tile]!;
  const body = reachesBack && standing.length > 1 ? standing[standing.length - 1]! : standing[0]!;
  const dmg = Math.min(body.hp, flankDamage(raw, angle));
  body.hp -= dmg;
  body.touched = true;
  q.grudge = me;
  if (body.hp <= 0) body.fate = 'downed';
  q.facing = facingToward(q.tile, hero.tile!);
  s.events.push({ e: 'squad-hit', hero: me, squad: k, body: body.id, dmg, fate: body.fate });
  rateAction(s, hero, RATINGS.strike);
  if (body.fate === 'downed') addRatings(s, GRID_RATINGS.down, 'action');
}

/** R64: the mask a Greyling's unit wears (its front body's), or undefined for one of Achrom's ash soldiers. */
export function moodOf(q: SquadState): Mask | undefined {
  const body = q.bodies[0];
  if (!body || body.ash) return undefined;
  return maskOf(body.id);
}

/**
 * R8.5: the squads' turn, after the monster's: a squad next to a hero hits them
 * once for each body standing (halved in a suit or braced); otherwise it walks
 * toward the nearest hero and drains the tile it left to grey.
 *
 * R64 (owner's picks, 17 Dec): each Greyling acts out the feeling its mask froze in.
 * - Smiling, the Superfan: wants to be on TV. It walks for the nearest live
 *   camera and crowds an operator next to it before any hero, a half blow
 *   (it wants the shot, not the camera broken; a full blow cut the feed on the
 *   safe bot in 6 of 10 Inklash fights).
 * - Crying, the Mourner: its grab holds the hero in place next round; it walks
 *   to stand over a downed Greyling and stays there, the protector.
 * - Angry, the Heckler: holds a grudge against whoever last hurt it, goes after
 *   them, throws debris through cover and strikes first, before the monster.
 * - Scared, the Runaway: keeps away from the heroes, hiding beside crates and
 *   other Greylings, and only lashes out when cornered. Easiest to avoid.
 * - Disgusted, the Critic: goes after whoever last played to the cameras; its
 *   backhand shoves the hero a tile and its boos cost ratings.
 * Ash soldiers (no mask) keep the plain behaviour. `which` picks the Hecklers
 * ('first'), everyone else ('rest'), or all.
 */
function squadsAct(fight: FightDef, s: BattleState, which: 'first' | 'rest' | 'all' = 'all'): void {
  const heights = setOf(fight)!.heights;
  s.squads?.forEach((q, k) => {
    if (!squadUp(q)) return;
    const mood = moodOf(q);
    if (which === 'first' && mood !== 'angry') return;
    if (which === 'rest' && mood === 'angry') return;
    const standing = s.heroes.filter((h) => !h.down);
    if (standing.length === 0) return;
    const bodies = q.bodies.filter((b) => b.fate === 'standing').length;
    const tag = mood ? { mood } : {};
    if (mood === 'scared') {
      runaway(fight, s, q, k, standing);
      return;
    }
    // R64: the Superfan goes for the crew before any hero.
    if (mood === 'smiling') {
      const fan = crewBeside(s, q.tile);
      if (fan >= 0) {
        beatCrew(fight, s, q, k, fan, true);
        return;
      }
    }
    const beside = standing.filter((h) => distance(h.tile!, q.tile) === 1);
    const marked = markedHero(s, q, mood);
    const next = beside.find((h) => h === marked) ?? beside[0];
    if (next) {
      let dmg = 0;
      for (let n = 0; n < bodies; n++) dmg += roll(s, SQUAD.hit[0], SQUAD.hit[1]);
      if (next.morphed) dmg = halve(dmg);
      dmg = braced(fight, s, next, dmg);
      q.facing = facingToward(q.tile, next.tile!);
      const extra: { held?: true; shove?: number; boo?: number } = {};
      if (mood === 'disgusted') extra.boo = loseRatings(s, MOODS.boo);
      s.events.push({ e: 'squad-attack', squad: k, target: colourIndex(next), dmg, ...tag, ...extra });
      hurt(fight, s, next, dmg);
      if (!next.down && mood === 'crying') {
        next.heldRound = s.round + 1;
        s.events.push({ e: 'squad-attack', squad: k, target: colourIndex(next), dmg: 0, ...tag, held: true });
      }
      if (!next.down && mood === 'disgusted') {
        const to = shoveTile(fight, s, q.tile, next.tile!);
        if (to >= 0) {
          next.tile = to;
          s.events.push({ e: 'squad-attack', squad: k, target: colourIndex(next), dmg: 0, ...tag, shove: to });
        }
      }
      return;
    }
    // R46.1: with no hero beside it, a squad beats on a camera operator next to it.
    const crew = crewBeside(s, q.tile);
    if (crew >= 0) {
      beatCrew(fight, s, q, k, crew);
      return;
    }
    // R40.5: a hero in a clear row or column a few tiles off gets debris thrown at them instead.
    // R64: cover from the thrower halves it, except for the Heckler, who throws through it.
    for (const dir of [0, 1, 2, 3] as const) {
      const b = boltPath(fight, s, q.tile, dir, SQUAD_THROW.range);
      if (b.what !== 'hero' || b.dist < 2) continue;
      const target = s.heroes.find((h) => colourIndex(h) === b.k)!;
      let dmg = bodies * SQUAD_THROW.perBody;
      if (target.morphed) dmg = halve(dmg);
      dmg = braced(fight, s, target, dmg);
      q.facing = dir;
      s.events.push({ e: 'squad-throw', squad: k, target: b.k, dmg });
      if (mood !== 'angry' && inCover(fight, s, target, target.tile!, q.tile)) {
        dmg = halve(dmg);
        s.events.push({ e: 'in-cover', hero: b.k, aim: -1 });
      }
      hurt(fight, s, target, dmg);
      return;
    }
    const goal = squadGoal(s, q, mood, standing);
    if (goal < 0) return;
    const blocked = occupied(s);
    const from = q.tile;
    let at = from;
    for (let n = 0; n < SQUAD.move; n++) {
      const step = stepToward(heights, at, goal, blocked);
      if (step < 0) break;
      at = step;
    }
    if (at === from) return;
    q.tile = at;
    q.facing = facingToward(at, goal);
    if (!s.grey!.includes(from)) s.grey!.push(from);
    s.events.push({ e: 'squad-move', squad: k, from, to: at, ...tag });
  });
}

/** R64: the hero a mask is after, if they still stand: the Heckler's grudge, the Critic's last showboat. */
function markedHero(s: BattleState, q: SquadState, mood: Mask | undefined): HeroState | undefined {
  const k = mood === 'angry' ? q.grudge : mood === 'disgusted' ? s.lastPlay : undefined;
  if (k === undefined) return undefined;
  return s.heroes.find((h) => !h.down && colourIndex(h) === k);
}

/** R64: where a squad with no one to hit walks: toward its mask's mark, or -1 to hold its ground (the Mourner over a downed Greyling). */
function squadGoal(s: BattleState, q: SquadState, mood: Mask | undefined, standing: readonly HeroState[]): number {
  const nearest = standing.reduce((a, h) => (distance(h.tile!, q.tile) < distance(a.tile!, q.tile) ? h : a)).tile!;
  const liveCams = (s.cameras ?? []).filter((_, n) => (s.cameraHp?.[n] ?? 0) > 0);
  const closest = (tiles: readonly number[]): number => tiles.reduce((a, t) => (distance(t, q.tile) < distance(a, q.tile) ? t : a));
  if (mood === 'smiling' && liveCams.length > 0) return closest(liveCams);
  if (mood === 'crying') {
    const fallen = (s.squads ?? []).filter((o) => o !== q && !squadUp(o) && o.bodies.some((b) => b.fate === 'downed')).map((o) => o.tile);
    if (fallen.length > 0) {
      const over = closest(fallen);
      return distance(over, q.tile) <= 1 ? -1 : over;
    }
  }
  const marked = markedHero(s, q, mood);
  if (marked) return marked.tile!;
  // R46.1: the nearest hero, or a camera operator who is nearer still (a hero wins a tie).
  let goal = nearest;
  for (const c of liveCams) if (distance(c, q.tile) < distance(goal, q.tile)) goal = c;
  return goal;
}

/** R46.1: squad `k` beats on camera operator `n` next to it, a blow per standing body; `soft` halves it (R64, the Superfan). */
function beatCrew(fight: FightDef, s: BattleState, q: SquadState, k: number, n: number, soft = false): void {
  let dmg = 0;
  for (const b of q.bodies) if (b.fate === 'standing') dmg += roll(s, SQUAD.hit[0], SQUAD.hit[1]);
  if (soft) dmg = halve(dmg);
  q.facing = facingToward(q.tile, s.cameras![n]!);
  if (!coverFor(fight, s, n, dmg, -1)) hurtCrew(s, n, dmg, -1, k);
}

/** R64: the tile one step past `at`, straight away from `from`, if a shoved hero can land there (on the board, free, at most one level up), else -1. */
function shoveTile(fight: FightDef, s: BattleState, from: number, at: number): number {
  const d = facingToward(from, at);
  const to = stepFrom(at, d);
  if (to < 0) return -1;
  const h = setOf(fight)!.heights;
  if (occupied(s).has(to) || h[to]! - h[at]! > 1) return -1;
  return to;
}

/**
 * R64, the Runaway (Scared mask): it walks to the reachable tile furthest from
 * every hero, the nearer to a crate or another Greyling the better, and only
 * flails at a hero next to it when it cannot get any further away.
 */
function runaway(fight: FightDef, s: BattleState, q: SquadState, k: number, standing: readonly HeroState[]): void {
  const heights = setOf(fight)!.heights;
  const away = (t: number): number => Math.min(...standing.map((h) => distance(h.tile!, t)));
  const hidden = (t: number): number =>
    neighbours(t).some((n) => heights[n]! > heights[t]! || (s.squads ?? []).some((o) => o !== q && squadUp(o) && o.tile === n)) ? 1 : 0;
  const score = (t: number): number => away(t) * 2 + hidden(t);
  const from = q.tile;
  let best = from;
  for (const t of reachable(heights, from, SQUAD.move, occupied(s))) if (score(t) > score(best)) best = t;
  if (away(best) <= 1) {
    const next = standing.find((h) => distance(h.tile!, from) === 1);
    if (!next) return;
    let dmg = 0;
    for (const b of q.bodies) if (b.fate === 'standing') dmg += roll(s, SQUAD.hit[0], SQUAD.hit[1]);
    if (next.morphed) dmg = halve(dmg);
    dmg = braced(fight, s, next, dmg);
    q.facing = facingToward(from, next.tile!);
    s.events.push({ e: 'squad-attack', squad: k, target: colourIndex(next), dmg, mood: 'scared' });
    hurt(fight, s, next, dmg);
    return;
  }
  if (best === from) return;
  q.tile = best;
  q.facing = facingToward(from, best);
  if (!s.grey!.includes(from)) s.grey!.push(from);
  s.events.push({ e: 'squad-move', squad: k, from, to: best, mood: 'scared' });
}

/** R18.3: a hero who ends a move on a trapped person brings them out. */
function rescueAt(s: BattleState, hero: HeroState, tile: number): void {
  const k = s.trapped?.findIndex((t) => t.tile === tile && t.fate === 'waiting') ?? -1;
  if (k < 0) return;
  s.trapped![k]!.fate = 'saved';
  s.events.push({ e: 'rescue', hero: colourIndex(hero), k });
  addRatings(s, GRID_RATINGS.rescue, 'rescue');
}

/** R18.3: after the squads move, anyone still trapped next to a standing squad is greyed. */
function greyTrapped(s: BattleState): void {
  s.trapped?.forEach((t, k) => {
    if (t.fate !== 'waiting') return;
    if (!(s.squads ?? []).some((q) => squadUp(q) && distance(q.tile, t.tile) <= 1)) return;
    t.fate = 'lost';
    s.events.push({ e: 'greyed', k });
  });
}

/** R8.4: each standing ally next to a striker who landed a hit may join in, for half the damage. */
function teamUp(s: BattleState, striker: HeroState, dmg: number): void {
  for (const ally of s.heroes) {
    if (ally === striker || ally.down || s.monster.hp <= 0 || distance(ally.tile!, striker.tile!) !== 1) continue;
    const [r, rng] = nextInt(s.rng, 100);
    s.rng = rng;
    if (r >= GRID.teamChance) continue;
    const extra = hitMonster(s, Math.max(1, dmg >> 1));
    s.events.push({ e: 'team', hero: colourIndex(ally), dmg: extra });
    addRatings(s, GRID_RATINGS.team, 'team');
  }
}

/** Whether a hero can strike the monster from where they stand. Always true off the grid. */
export function canStrike(fight: FightDef, s: BattleState, hero: HeroState): boolean {
  if (!onGrid(s)) return true;
  if (!monsterUp(s)) return false;
  return distance(hero.tile!, s.monster.tile!) <= strikeReach(fight, hero.tile!, s.monster.tile!);
}

function newHero(colour: Colour, fight?: FightDef): HeroState {
  // R42: a Bodyguard comes on with more HP.
  const hp = TUNING.heroHp + (fight?.crew?.[colour]?.job === 'guardian' ? JOB_TUNING.guardianHp : 0);
  return { colour, hp, maxHp: hp, morphed: false, down: false, acted: false };
}

/** The heroes who may still act this round, in colour order. Empty when the fight is over. */
export function readyHeroes(state: BattleState): HeroState[] {
  if (state.outcome !== 'ongoing') return [];
  return state.heroes.filter((h) => !h.down && !h.acted);
}

export const colourIndex = (hero: HeroState): number => COLOURS.indexOf(hero.colour);

/** The colour of the suit a hero wears: their own, unless Inklash has retuned it. */
export const suitOf = (hero: HeroState): number => hero.suit ?? colourIndex(hero);

/** The mix a mix input makes, from the two heroes' suits; undefined for any other input. */
export function mixOf(state: BattleState, input: BattleInput): MixDef | undefined {
  if (input.act !== 'mix') return undefined;
  const a = state.heroes.find((h) => colourIndex(h) === input.hero);
  const b = state.heroes.find((h) => colourIndex(h) === input.partner);
  return a && b ? mixFor(suitOf(a), suitOf(b)) : undefined;
}

/** Whether the white finisher is open: all five present, standing and morphed, nobody has acted, the meter can pay, and it will finish the monster. */
export function finaleReady(state: BattleState): boolean {
  return (
    state.outcome === 'ongoing' &&
    state.heroes.length === COLOURS.length &&
    state.heroes.every((h) => h.morphed && !h.down && !h.acted) &&
    state.meter >= MIX.finaleCost &&
    state.monster.hp <= MIX.finaleHit &&
    (!onGrid(state) || (state.moving ?? -1) < 0) &&
    (!onGrid(state) || state.heroes.every((h) => distance(h.tile!, state.heroes[0]!.tile!) <= GRID.finaleReach))
  );
}

/** Every input the player may make now, hero by hero in colour order. Bots, the screen and replays share this list. */
export function legalInputs(state: BattleState, fight?: FightDef): BattleInput[] {
  if (onGrid(state)) return gridInputs(state, fight ?? gridFight(state));
  const out = readyHeroes(state).flatMap((hero) => actionsFor(state, hero, fight));
  const lead = readyHeroes(state)[0];
  if (lead && finaleReady(state)) out.push({ hero: colourIndex(lead), act: 'finale' });
  return out;
}

/**
 * A grid fight's inputs: a hero who has started their turn (R40.1: spent one of
 * their actions) must finish it; otherwise any ready hero may walk or act. The fight is found from the state
 * when the caller does not pass it.
 */
function gridInputs(state: BattleState, fight: FightDef): BattleInput[] {
  if (state.outcome !== 'ongoing') return [];
  const moving = state.moving ?? -1;
  if (moving >= 0) {
    const hero = state.heroes.find((h) => colourIndex(h) === moving)!;
    return [...actionsFor(state, hero, fight), ...movesFor(fight, state, hero).map((to): BattleInput => ({ hero: moving, act: 'move', to }))];
  }
  const out: BattleInput[] = [];
  for (const hero of readyHeroes(state)) {
    out.push(...actionsFor(state, hero, fight));
    for (const to of movesFor(fight, state, hero)) out.push({ hero: colourIndex(hero), act: 'move', to });
  }
  const lead = readyHeroes(state)[0];
  if (lead && finaleReady(state)) out.push({ hero: colourIndex(lead), act: 'finale' });
  return out;
}

const gridFights = new Map<string, FightDef>();
/** Registers a grid fight so its state alone can find it (battleRules does this). */
export function registerFight(fight: FightDef): void {
  gridFights.set(fight.id, fight);
}
/** R42: the registered fight a state belongs to, board or not, if any (for the crew's skills when no fight is passed). */
export const knownFight = (state: BattleState): FightDef | undefined => gridFights.get(state.fight);
/** The registered grid fight a board state belongs to (battleRules registers it). */
export function gridFight(state: BattleState): FightDef {
  const f = gridFights.get(state.fight);
  if (!f) throw new Error(`grid fight ${state.fight} is not registered`);
  return f;
}

/** What one ready hero may do (the finale is the team's, so it is not listed here). */
export function actionsFor(state: BattleState, hero: HeroState, fight?: FightDef): BattleInput[] {
  if (state.outcome !== 'ongoing' || hero.down || hero.acted) return [];
  const f = onGrid(state) ? (fight ?? gridFight(state)) : undefined;
  const me = colourIndex(hero);
  const out: BattleInput[] = [];
  if (!f || canStrike(f, state, hero)) out.push({ hero: me, act: 'strike' });
  if (f) state.squads?.forEach((q, k) => canStrikeSquad(f, hero, q) && out.push({ hero: me, act: 'strike', target: k + 1 }));
  if (f) state.shards?.forEach((sh, k) => canStrikeShard(f, hero, sh) && out.push({ hero: me, act: 'strike', target: SHARD_TARGET + k }));
  if (!hero.morphed && state.meter >= TUNING.morphCost) out.push({ hero: me, act: 'morph' });
  out.push({ hero: me, act: 'play' }, { hero: me, act: 'distract' });
  // R40.1: one brace a round is all there is (a second would do nothing).
  if (f && !hero.guard) out.push({ hero: me, act: 'guard' });
  if (f) out.push({ hero: me, act: 'watch' }, ...shotsFor(f, state, hero));
  if (f && crewBeside(state, hero.tile!) >= 0) out.push({ hero: me, act: 'cover' });
  if (f) out.push(...throwsFor(f, state, hero));
  const ff = fight ?? knownFight(state);
  const reach = healReach(ff, hero);
  for (const h of state.heroes) {
    if (h.down ? !canRevive(ff, state, hero, h) : h.hp >= h.maxHp) continue;
    if (f && distance(hero.tile!, h.tile!) > reach) continue;
    out.push({ hero: me, act: 'heal', target: colourIndex(h) });
  }
  // R46.1: patch up a camera operator in reach who is hurt (never one who is down).
  if (f) {
    const n = crewBeside(state, hero.tile!, reach);
    if (n >= 0 && state.cameraHp![n]! < (state.cameraMax ?? CAMERA.hp)) out.push({ hero: me, act: 'heal', target: CREW_TARGET });
  }
  if (hero.morphed) {
    for (const h of state.heroes) {
      if (h === hero || !h.morphed || h.down || h.acted) continue;
      if (f && !mixInReach(state, hero, h)) continue;
      out.push({ hero: me, act: 'mix', partner: colourIndex(h) });
    }
  }
  return out;
}

/**
 * R9.3: the throws a hero standing where they are could make: an ally (standing)
 * or a squad (with a body standing) on a tile next to them, onto a free tile up
 * to THROW.reach steps from the thrower. Sorted by who, then tile.
 */
export function throwsFor(fight: FightDef, s: BattleState, hero: HeroState): BattleInput[] {
  const set = setOf(fight);
  if (!set || hero.tile === undefined) return [];
  const me = colourIndex(hero);
  const free = (t: number) => !taken.has(t);
  const taken = occupied(s);
  const spots = set.heights.map((_, t) => t).filter((t) => free(t) && distance(hero.tile!, t) <= THROW.reach);
  const out: BattleInput[] = [];
  for (const h of s.heroes) {
    if (h === hero || h.down || distance(h.tile!, hero.tile!) !== 1) continue;
    for (const to of spots) out.push({ hero: me, act: 'throw', who: colourIndex(h), to });
  }
  s.squads?.forEach((q, k) => {
    if (!squadUp(q) || distance(q.tile, hero.tile!) !== 1) return;
    for (const to of spots) out.push({ hero: me, act: 'throw', who: GREYLING_WHO + k, to });
  });
  return out;
}

/** R9.3: a throw lands. An ally keeps their turn; a squad's standing bodies take the fall. */
function throwUnit(s: BattleState, hero: HeroState, who: number, to: number): void {
  const me = colourIndex(hero);
  if (who < 5) {
    const ally = s.heroes.find((h) => colourIndex(h) === who)!;
    s.events.push({ e: 'throw', hero: me, who, from: ally.tile!, to, dmg: 0 });
    ally.tile = to;
    addRatings(s, THROW.allyRatings, 'throw');
    return;
  }
  const q = s.squads![who - GREYLING_WHO]!;
  s.events.push({ e: 'throw', hero: me, who, from: q.tile, to, dmg: THROW.squadDmg });
  q.tile = to;
  q.grudge = me;
  for (const b of q.bodies) {
    if (b.fate !== 'standing') continue;
    b.hp = Math.max(0, b.hp - THROW.squadDmg);
    b.touched = true;
    if (b.hp === 0) b.fate = 'downed';
  }
  addRatings(s, THROW.squadRatings, 'throw');
}

/** Whether a mix aims at the monster (and rolls to hit), by its reach on the board. */
export const mixAims = (id: MixId): boolean => GRID.mixReach[id] !== undefined;

/** R8.4: a mix aimed at the monster needs both heroes within its reach of it; any other mix needs the pair close together. */
export function mixInReach(s: BattleState, a: HeroState, b: HeroState): boolean {
  if (!onGrid(s)) return true;
  const mix = mixFor(suitOf(a), suitOf(b));
  const reach = GRID.mixReach[mix.id];
  if (reach === undefined) return distance(a.tile!, b.tile!) <= GRID.pairReach;
  const m = s.monster.tile!;
  return distance(a.tile!, m) <= reach && distance(b.tile!, m) <= reach;
}

export function inputKey(input: BattleInput): string {
  const raw = input as { hero?: unknown; act?: unknown; target?: unknown; partner?: unknown; to?: unknown; who?: unknown };
  if (raw.act === 'throw') return `${String(raw.hero)}:throw:${String(raw.who)}:${String(raw.to)}`;
  return `${String(raw.hero)}:${String(raw.act)}:${String(raw.target ?? raw.partner ?? raw.to ?? (raw as { dir?: unknown }).dir ?? '')}`;
}

function stepBattle(fight: FightDef, prev: BattleState, input: BattleInput): BattleState {
  if (prev.outcome !== 'ongoing') throw new IllegalInput('the fight is over');
  if (typeof input !== 'object' || input === null) throw new IllegalInput(`input is not an action: ${String(input)}`);
  const key = inputKey(input);
  if (!legalInputs(prev, fight).some((l) => inputKey(l) === key)) {
    throw new IllegalInput(`illegal input ${JSON.stringify(input)} in round ${prev.round}`);
  }
  const s = clone(prev);
  s.events = [];
  const hero = s.heroes.find((h) => colourIndex(h) === input.hero)!;
  const me = input.hero;
  let blow: Blow = 'strike';

  if (input.act === 'move') {
    const dash = !walksFor(fight, s, hero).walk.includes(input.to);
    s.events.push(dash ? { e: 'move', hero: me, from: hero.tile!, to: input.to, dash } : { e: 'move', hero: me, from: hero.tile!, to: input.to });
    if (aimedAt(s, hero.tile!) && !aimedAt(s, input.to)) addRatings(s, GRID_RATINGS.dodge, 'dodge');
    hero.tile = input.to;
    hero.moved = true;
    rescueAt(s, hero, input.to);
    spend(s, hero, dash);
    if (readyHeroes(s).length === 0) endRound(fight, s);
    return s;
  }

  switch (input.act) {
    case 'strike': {
      const [lo, hi] = hero.morphed ? TUNING.strikeMorphed : TUNING.strikeUnmorphed;
      const bonus = strikeBonus(fight, s, hero);
      if (input.target && input.target >= SHARD_TARGET) {
        strikeShard(fight, s, hero, input.target - SHARD_TARGET, roll(s, lo, hi) + bonus);
        break;
      }
      if (input.target) {
        strikeSquad(fight, s, hero, input.target - 1, panelDamage(s, hero, roll(s, lo, hi) + bonus));
        break;
      }
      const angle = onGrid(s) ? gridAttack(fight, s, hero, 'strike') : 'front';
      if (angle === null) break;
      const flurry = (hero.struck ?? 0) > 0 && hasSkill(fight, hero, 'flurry') ? JOB_TUNING.flurry : 0;
      const haymaker = angle === 'front' && onGrid(s) && hasSkill(fight, hero, 'haymaker') ? JOB_TUNING.haymaker : 0;
      const dmg = hitMonster(s, maskDamage(fight, flankDamage(panelDamage(s, hero, roll(s, lo, hi) + bonus + flurry + haymaker), angle), angle));
      hero.struck = (hero.struck ?? 0) + 1;
      s.events.push({ e: 'strike', hero: me, dmg });
      rateAction(s, hero, RATINGS.strike);
      if (onGrid(s)) teamUp(s, hero, dmg);
      if (onGrid(s) && s.monster.hp > 0 && (angle === 'back' || heightOver(fight, s, hero) > 0)) push(fight, s, hero);
      // R42 Showstopper: a finishing strike gets the flair of a mix.
      if (s.monster.hp <= 0 && hasSkill(fight, hero, 'showstopper')) blow = 'mix';
      break;
    }
    case 'morph':
      s.meter -= TUNING.morphCost;
      hero.morphed = true;
      s.events.push({ e: 'morph', hero: me });
      rateAction(s, hero, RATINGS.morph);
      break;
    case 'play': {
      const gain = hero.morphed ? TUNING.playMeterMorphed : TUNING.playMeterUnmorphed;
      s.meter = Math.min(TUNING.meterMax, s.meter + gain);
      s.events.push({ e: 'play', hero: me, meter: gain, pose: hero.morphed });
      s.lastPlay = me;
      if (hero.morphed && s.recapPoses !== undefined) s.recapPoses += 1;
      rateAction(s, hero, (hero.morphed ? RATINGS.pose : RATINGS.play) + (hasSkill(fight, hero, 'hype') ? JOB_TUNING.hype : 0));
      break;
    }
    case 'throw':
      throwUnit(s, hero, input.who, input.to);
      break;
    case 'guard':
      hero.guard = true;
      s.events.push({ e: 'guard', hero: me });
      rateAction(s, hero, GRID_RATINGS.guard);
      break;
    case 'watch':
      hero.watch = true;
      s.events.push({ e: 'watch', hero: me });
      break;
    case 'cover': {
      const n = crewBeside(s, hero.tile!);
      hero.cover = n;
      s.events.push({ e: 'shield-crew', hero: me, camera: n });
      break;
    }
    case 'shoot':
      shoot(fight, s, hero, input.dir as Facing);
      break;
    case 'distract':
      s.monster.distractedBy = me;
      s.events.push({ e: 'distract', hero: me });
      rateAction(s, hero, RATINGS.distract);
      if (onGrid(s) && !hero.guard && hasSkill(fight, hero, 'taunt')) {
        hero.guard = true;
        s.events.push({ e: 'guard', hero: me });
      }
      break;
    case 'heal': {
      if (input.target === CREW_TARGET) {
        const n = crewBeside(s, hero.tile!, healReach(fight, hero));
        const base = TUNING.heal + (jobOf(fight, hero) === 'medic' ? JOB_TUNING.medicHeal : 0);
        const hp = s.cameraHp![n]!;
        // R49.1: a field dressing, not a hero's heal: half of it.
        const amount = Math.min(base >> 1, (s.cameraMax ?? CAMERA.hp) - hp);
        s.cameraHp![n] = hp + amount;
        s.events.push({ e: 'crew-heal', hero: me, camera: n, amount });
        if (hasSkill(fight, hero, 'pep-talk')) s.meter = Math.min(TUNING.meterMax, s.meter + JOB_TUNING.pepTalk);
        rateAction(s, hero, RATINGS.heal);
        break;
      }
      const target = s.heroes.find((h) => colourIndex(h) === input.target)!;
      let base = TUNING.heal + (jobOf(fight, hero) === 'medic' ? JOB_TUNING.medicHeal : 0);
      if (hasSkill(fight, hero, 'triage') && target.hp * 4 <= target.maxHp) base *= 2;
      if (target.down) {
        // R42 Revive: back on their feet, out of the suit, with the heal's HP.
        target.down = false;
        target.morphed = false;
        target.hp = Math.min(base, target.maxHp);
        target.acted = true;
        s.events.push({ e: 'lift', hero: me, target: input.target, amount: target.hp });
      } else {
        const amount = heal(target, base);
        s.events.push({ e: 'heal', hero: me, target: input.target, amount });
      }
      if (hasSkill(fight, hero, 'pep-talk')) s.meter = Math.min(TUNING.meterMax, s.meter + JOB_TUNING.pepTalk);
      rateAction(s, hero, RATINGS.heal);
      break;
    }
    case 'mix': {
      const partner = s.heroes.find((h) => colourIndex(h) === input.partner)!;
      partner.acted = true;
      // A rerun as the final blow gets no flair: the audience has seen it.
      blow = applyMix(fight, s, hero, partner) ? 'strike' : 'mix';
      break;
    }
    case 'finale': {
      for (const h of s.heroes) h.acted = true;
      s.meter -= MIX.finaleCost;
      const dmg = hitMonster(s, MIX.finaleHit);
      s.events.push({ e: 'finale', hero: me, dmg });
      addRatings(s, RATINGS.finale, 'action');
      blow = 'finale';
      break;
    }
  }
  if (onGrid(s) && input.act === 'guard' && hasSkill(fight, hero, 'stand-firm')) s.moving = me;
  else if (onGrid(s)) spend(s, hero, input.act === 'mix' || input.act === 'finale' || input.act === 'watch' || input.act === 'cover');
  else hero.acted = true;
  if (input.act === 'finale' && s.moving !== undefined) s.moving = -1;

  if (beaten(s)) {
    win(fight, s, blow);
    return s;
  }
  if (readyHeroes(s).length === 0) endRound(fight, s);
  return s;
}

/**
 * R40.1: a hero on the board spends one action (or the rest of the turn, for a
 * mix or the finale). A hero with an action left must finish their turn next;
 * one with none has acted.
 */
function spend(s: BattleState, hero: HeroState, all: boolean): void {
  const spent = all ? GRID.actions : (hero.spent ?? 0) + 1;
  hero.spent = spent;
  if (spent >= GRID.actions) {
    hero.acted = true;
    s.moving = -1;
  } else {
    s.moving = colourIndex(hero);
  }
}

/** R40.1: actions a hero has left this round (1 off the board until they act). */
export const actionsLeft = (hero: HeroState): number => (hero.acted || hero.down ? 0 : GRID.actions - (hero.spent ?? 0));

/** Applies the mix of two heroes' colours. Returns whether it was a rerun. */
function applyMix(fight: FightDef, s: BattleState, a: HeroState, b: HeroState): boolean {
  const mix = mixFor(suitOf(a), suitOf(b));
  let angle: 'front' | 'side' | 'back' = 'front';
  if (onGrid(s) && mixAims(mix.id)) {
    const landed = gridAttack(fight, s, a, 'mix');
    if (landed === null) return true;
    angle = landed;
  }
  // Mixes take the angle's better chance to land, but not its extra damage: they are big enough (R8.7). Achrom's mask still halves one face on.
  const flank = (n: number): number => maskDamage(fight, n, angle);
  const first = !s.mixesUsed.includes(mix.id);
  const rerun = isRerun(s, mix.id);
  if (first) s.mixesUsed.push(mix.id);
  if (s.freshMixes && !onReel(s, mix.id) && !s.freshMixes.includes(mix.id)) s.freshMixes.push(mix.id);
  if (s.recapReel && !s.recapReel.includes(mix.id)) s.recapReel.push(mix.id);
  s.lastMix = mix.id;
  s.lastMixRound = s.round;
  let dmg = 0;
  let bonus = 0;
  switch (mix.id) {
    case 'violet':
      dmg = hitMonster(s, flank(roll(s, MIX.violetHit[0], MIX.violetHit[1])));
      break;
    case 'sunburst':
      dmg = hitMonster(s, flank(roll(s, MIX.sunburstHit[0], MIX.sunburstHit[1])));
      s.monster.burn = MIX.sunburstRounds;
      s.monster.burnDmg = MIX.sunburstBurn;
      if (s.wax?.length) {
        s.events.push({ e: 'melt', tiles: [...s.wax] });
        s.wax = [];
      }
      break;
    case 'amber':
      dmg = hitMonster(s, flank(roll(s, MIX.amberHit[0], MIX.amberHit[1])));
      s.monster.stunned = true;
      break;
    case 'ruby':
      dmg = hitMonster(s, flank(MIX.rubyBase + MIX.rubyPerMix * s.mixesUsed.length));
      break;
    case 'seafoam':
      s.monster.shield = MIX.seafoamHits;
      break;
    case 'teal':
      for (const h of s.heroes) if (!h.down) heal(h, MIX.tealHeal);
      break;
    case 'lilac':
      s.monster.exposed = true;
      break;
    case 'lime': {
      const before = s.meter;
      s.meter = Math.min(TUNING.meterMax, s.meter + MIX.limeMeter);
      s.events.push({ e: 'meter', amount: s.meter - before });
      break;
    }
    case 'coral':
      for (const h of s.heroes) if (!h.down) heal(h, MIX.coralHeal);
      bonus = MIX.coralRatings;
      break;
    case 'mint': {
      const downed = s.heroes.find((h) => h.down);
      if (downed) {
        downed.down = false;
        downed.acted = true;
        downed.hp = downed.maxHp >> 1;
        s.events.push({ e: 'revive', hero: colourIndex(downed), hp: downed.hp });
      } else {
        const low = s.heroes.reduce((m, h) => (h.hp - h.maxHp < m.hp - m.maxHp ? h : m));
        heal(low, low.maxHp);
      }
      break;
    }
  }
  s.events.push({ e: 'mix', mix: mix.id, hero: colourIndex(a), partner: colourIndex(b), dmg });
  const hurtest = a.hp * b.maxHp <= b.hp * a.maxHp ? a : b;
  rateAction(s, hurtest, (rerun ? RATINGS.mix >> 1 : RATINGS.mix) + bonus);
  // A mix Loopwyrm has on its reel is not new to anyone (R6).
  if (first && !onReel(s, mix.id)) addRatings(s, RATINGS.newMix, 'new-mix');
  return rerun;
}

/** The same mix this round or the round before, or one on Loopwyrm's reel (R6): the audience has seen it, so it pays half. */
export const isRerun = (s: BattleState, id: MixId): boolean => (s.lastMix === id && s.round - s.lastMixRound <= 1) || onReel(s, id);

/** The monster's turn, then the next round begins (or the fight ends). */
function endRound(fight: FightDef, s: BattleState): void {
  laughTrackGimmick(s);
  // R64: the Angry mask (the Heckler) always strikes first, before the monster's turn.
  if (s.squads && s.heroes.some((h) => !h.down)) squadsAct(fight, s, 'first');
  if (s.heroes.every((h) => h.down)) {
    s.outcome = 'lost';
    s.events.push({ e: 'lost', why: 'wiped' });
    return;
  }
  if (s.monster.burn > 0) {
    s.monster.burn -= 1;
    const dmg = Math.min(s.monster.hp, s.monster.burnDmg);
    s.monster.hp -= dmg;
    s.events.push({ e: 'burn', dmg });
    if (beaten(s)) {
      win(fight, s, 'burn');
      return;
    }
  }
  if (s.monster.stunned) {
    s.monster.stunned = false;
    s.monster.distractedBy = -1;
    s.events.push({ e: 'stunned' });
    if (s.monster.aims) s.monster.aims = [];
  } else if (onGrid(s)) {
    if (monsterUp(s)) strikeAims(fight, s);
    // R42 Riposte can end the fight from the monster's own turn.
    if (beaten(s)) {
      win(fight, s, 'strike');
      return;
    }
  } else {
    for (let k = 0; k < fight.monster.attacks && s.heroes.some((h) => !h.down); k++) monsterAttack(fight, s);
  }
  if (s.cameraHp?.length && s.cameraHp.every((hp) => hp <= 0)) {
    s.outcome = 'lost';
    s.events.push({ e: 'lost', why: 'feed-cut' });
    return;
  }
  if (s.squads && s.heroes.some((h) => !h.down)) squadsAct(fight, s, 'rest');
  if (s.cameraHp?.length && s.cameraHp.every((hp) => hp <= 0)) {
    s.outcome = 'lost';
    s.events.push({ e: 'lost', why: 'feed-cut' });
    return;
  }
  greyTrapped(s);
  fieldDressing(fight, s);
  watchComeback(s);
  if (s.heroes.every((h) => h.down)) {
    s.outcome = 'lost';
    s.events.push({ e: 'lost', why: 'wiped' });
    return;
  }
  if (s.round >= fight.maxRounds) {
    s.outcome = 'lost';
    s.events.push({ e: 'lost', why: 'feed-cut' });
    return;
  }
  roundEndGimmick(fight, s);
  // Loopwyrm's clip hits the whole team, so it can end the fight (R6).
  if (s.heroes.every((h) => h.down)) {
    s.outcome = 'lost';
    s.events.push({ e: 'lost', why: 'wiped' });
    return;
  }
  s.round += 1;
  s.roundRatings = 0;
  s.meter = Math.min(TUNING.meterMax, s.meter + TUNING.meterPerRound);
  for (const h of s.heroes) {
    h.acted = false;
    if (h.moved) h.moved = false;
    if (h.spent !== undefined) delete h.spent;
    if (h.struck !== undefined) delete h.struck;
    if (h.guard) h.guard = false;
    if (h.cover !== undefined) delete h.cover;
    if (h.heldRound !== undefined && h.heldRound < s.round) delete h.heldRound;
  }
  s.events.push({ e: 'round', round: s.round, meter: s.meter });
  for (const colour of fight.heroes) {
    if (fight.arrivals?.[colour] !== s.round || s.heroes.some((h) => h.colour === colour)) continue;
    const arriving = newHero(colour, fight);
    if (s.arriveSuited?.includes(colour)) arriving.morphed = true;
    const worn = s.heroes.map(suitOf);
    if (worn.includes(colourIndex(arriving))) arriving.suit = COLOURS.findIndex((_, c) => !worn.includes(c));
    const set = setOf(fight);
    if (set) arriving.tile = startTile(set, s, colour);
    s.heroes.push(arriving);
    s.heroes.sort((a, b) => colourIndex(a) - colourIndex(b));
    s.events.push({ e: 'arrive', hero: COLOURS.indexOf(colour) });
  }
  if (onGrid(s) && monsterUp(s)) {
    const was = s.monster.tile!;
    stalk(fight, s);
    if (beaten(s)) {
      win(fight, s, 'strike');
      return;
    }
    if (monsterUp(s)) takeAim(fight, s, was);
  } else if (onGrid(s) && !monsterUp(s)) {
    s.monster.aims = [];
    delete s.monster.shots;
  }
  // R40.4: overwatch lasts through the monster's walk, then ends.
  for (const h of s.heroes) if (h.watch) delete h.watch;
}

/** Whether any of the monster's shown attacks will hit this tile. */
export const aimedAt = (s: BattleState, tile: number): boolean => s.monster.aims?.some((a) => a.includes(tile)) ?? false;

/**
 * The monster's shown attacks land (R8.3): each aim hits every standing hero on
 * its tiles, halved in a suit and halved again for a hero who braced. A hero who
 * drew its eye (Distract) takes the first aim alone, halved, wherever they stand.
 */
function strikeAims(fight: FightDef, s: BattleState): void {
  const m = s.monster;
  const aims = m.aims ?? [];
  const shots = m.shots ?? [];
  m.aims = [];
  delete m.shots;
  const distractor = s.heroes.find((h) => !h.down && colourIndex(h) === m.distractedBy);
  m.distractedBy = -1;
  aims.forEach((aim, k) => {
    if (shots.includes(k) && !(k === 0 && distractor)) {
      landShot(fight, s, aim, k);
      return;
    }
    (s.cameras ?? []).forEach((cam, n) => {
      if (aim.includes(cam) && (s.cameraHp?.[n] ?? 0) > 0) hitCamera(fight, s, n, k);
    });
    s.squads?.forEach((q, n) => {
      if (!squadUp(q) || !aim.includes(q.tile)) return;
      const dmg = roll(s, fight.monster.hit[0], fight.monster.hit[1]);
      const bodies: number[] = [];
      const destroyed: number[] = [];
      for (const b of q.bodies) {
        if (b.fate !== 'standing') continue;
        bodies.push(b.id);
        b.hp = Math.max(0, b.hp - dmg);
        if (b.hp === 0) {
          b.fate = 'destroyed';
          b.cause = 'monster';
          destroyed.push(b.id);
        }
      }
      const ratings = loseRatings(s, CAMERA.caughtRatings * destroyed.length);
      s.events.push({ e: 'caught', squad: n, aim: k, dmg, bodies, destroyed, ratings });
    });
    const targets = k === 0 && distractor ? [distractor] : s.heroes.filter((h) => !h.down && aim.includes(h.tile!));
    for (const target of targets) {
      let dmg = roll(s, fight.monster.hit[0], fight.monster.hit[1]);
      if (k === 0 && distractor) dmg = halve(dmg);
      if (target.morphed) dmg = halve(dmg);
      dmg = braced(fight, s, target, dmg);
      if (inCover(fight, s, target)) {
        dmg = halve(dmg);
        s.events.push({ e: 'in-cover', hero: colourIndex(target), aim: k });
        addRatings(s, COVER.ratings, 'cover');
      }
      if (m.shield > 0) {
        m.shield -= 1;
        dmg = halve(dmg);
        s.events.push({ e: 'shielded', dmg });
      }
      hurt(fight, s, target, dmg, k);
      riposte(fight, s, target);
    }
  });
}

/**
 * R40.5: a monster's shot lands: it flies out along the aim's tiles and hits the
 * first thing in its way. A hero takes the blow (halved in a suit, halved again
 * braced); a squad's front body takes it and is destroyed at 0; a camera is hit
 * as by an aim (a braced hero next to it still covers it); a shard or a crate
 * stops it.
 */
function landShot(fight: FightDef, s: BattleState, aim: readonly number[], k: number): void {
  const b = boltPath(fight, s, s.monster.tile!, 0, aim.length, aim);
  s.events.push({ e: 'bolt', aim: k, at: b.at });
  const m = s.monster;
  if (b.what === 'hero') {
    const target = s.heroes.find((h) => colourIndex(h) === b.k)!;
    let dmg = roll(s, fight.monster.hit[0], fight.monster.hit[1]);
    if (target.morphed) dmg = halve(dmg);
    dmg = braced(fight, s, target, dmg);
    if (m.shield > 0) {
      m.shield -= 1;
      dmg = halve(dmg);
      s.events.push({ e: 'shielded', dmg });
    }
    hurt(fight, s, target, dmg, k);
    riposte(fight, s, target);
  } else if (b.what === 'squad') {
    const q = s.squads![b.k]!;
    const body = q.bodies.find((x) => x.fate === 'standing')!;
    const dmg = roll(s, fight.monster.hit[0], fight.monster.hit[1]);
    body.hp = Math.max(0, body.hp - dmg);
    const destroyed = body.hp === 0 ? [body.id] : [];
    if (body.hp === 0) {
      body.fate = 'destroyed';
      body.cause = 'monster';
    }
    const ratings = loseRatings(s, CAMERA.caughtRatings * destroyed.length);
    s.events.push({ e: 'caught', squad: b.k, aim: k, dmg, bodies: [body.id], destroyed, ratings });
  } else if (b.what === 'camera') {
    hitCamera(fight, s, b.k, k);
  }
}

/** R40.2: an aim reaches a live camera: a braced hero next to it takes the blow, or the camera loses meter, ratings and a life. */
function hitCamera(fight: FightDef, s: BattleState, n: number, k: number): void {
  const dmg = roll(s, fight.monster.hit[0], fight.monster.hit[1]);
  if (coverFor(fight, s, n, dmg, k)) return;
  // R49: the audience dial makes the monster harder on the heroes; the operators take the blow as written.
  hurtCrew(s, n, Math.max(1, dmg - AUDIENCE_HIT * (fight.audience ?? 0)), k);
}

/** R49.2: a hero covering operator `n` takes the whole blow for them (no suit, no brace). Returns whether one did. */
function coverFor(fight: FightDef, s: BattleState, n: number, dmg: number, k: number): boolean {
  const guard = s.heroes.find((h) => !h.down && h.cover === n);
  if (!guard) return false;
  s.events.push({ e: 'cover', hero: colourIndex(guard), camera: n, aim: k, dmg });
  addRatings(s, COVER_CREW.ratings, 'cover');
  hurt(fight, s, guard, dmg, k);
  return true;
}

/** R46.1: camera `n`'s operator takes `dmg` (from aim `k`, or squad `squad`): the meter and the show pay, and at 0 the camera goes dark. */
function hurtCrew(s: BattleState, n: number, dmg: number, k: number, squad?: number): void {
  const meter = Math.min(s.meter, CAMERA.meter);
  s.meter -= meter;
  const ratings = loseRatings(s, CAMERA.ratings);
  const hp = s.cameraHp![n]!;
  const took = Math.min(hp, dmg);
  s.cameraHp![n] = hp - took;
  s.events.push({ e: 'camera-hit', camera: n, aim: k, meter, ratings, left: hp - took, dmg: took, ...(squad !== undefined ? { squad } : {}) });
  if (hp - took > 0) return;
  const lost = loseRatings(s, CAMERA.lostRatings);
  s.events.push({ e: 'camera-lost', camera: n, ratings: lost, last: s.cameraHp!.every((h) => h <= 0) });
}

/** R46.1: the live camera operator next to a tile with the least HP (the first on a tie), or -1. */
export function crewBeside(s: BattleState, tile: number, reach = 1): number {
  let best = -1;
  (s.cameras ?? []).forEach((c, n) => {
    const hp = s.cameraHp?.[n] ?? 0;
    if (hp <= 0 || distance(c, tile) > reach) return;
    if (best < 0 || hp < s.cameraHp![best]!) best = n;
  });
  return best;
}

/**
 * R40.2: whether a hero is in cover from the monster: a crate (a higher tile) or
 * a standing shard on the tile next to them toward the monster, along either
 * axis the monster lies on. Never the monster's own tile.
 */
export function inCover(fight: FightDef, s: BattleState, hero: HeroState, tile = hero.tile!, from = s.monster.tile!): boolean {
  if (!onGrid(s)) return false;
  const h = setOf(fight)!.heights;
  const m = from;
  const dx = Math.sign(tileX(m) - tileX(tile));
  const dy = Math.sign(tileY(m) - tileY(tile));
  const sides: number[] = [];
  if (dx !== 0) sides.push(tileAt(tileX(tile) + dx, tileY(tile)));
  if (dy !== 0) sides.push(tileAt(tileX(tile), tileY(tile) + dy));
  return sides.some((c) => c !== m && (h[c]! > h[tile]! || (s.shards ?? []).some((sh) => sh.hp > 0 && sh.tile === c)));
}

/**
 * R40.5: the tiles an aim would hurt if it landed now: all of them for a blast;
 * for a shot, those up to and including the first thing in its way (ignoring
 * `skip`, the hero weighing a step onto it).
 */
export function aimReach(fight: FightDef, s: BattleState, k: number, skip?: HeroState): readonly number[] {
  const aim = s.monster.aims?.[k] ?? [];
  if (!s.monster.shots?.includes(k)) return aim;
  const b = boltPath(fight, s, s.monster.tile!, 0, aim.length, aim, skip);
  const end = aim.indexOf(b.at);
  return end < 0 ? aim : aim.slice(0, end + 1);
}

/** The standing hero nearest the monster (ties to the earlier colour). */
function nearestHero(s: BattleState): HeroState | undefined {
  let best: HeroState | undefined;
  for (const h of s.heroes) {
    if (h.down) continue;
    if (!best || distance(h.tile!, s.monster.tile!) < distance(best.tile!, s.monster.tile!)) best = h;
  }
  return best;
}

/** R64: the standing hero nearest the monster who has an ally right beside them (Inklash's pick, to swap the pair), or undefined. */
function pairedHero(s: BattleState): HeroState | undefined {
  let best: HeroState | undefined;
  for (const h of s.heroes) {
    if (h.down || !s.heroes.some((o) => o !== h && !o.down && distance(o.tile!, h.tile!) === 1)) continue;
    if (!best || distance(h.tile!, s.monster.tile!) < distance(best.tile!, s.monster.tile!)) best = h;
  }
  return best;
}

/** The tiles the monster cannot walk through: standing heroes and squads, shards, the trapped, cameras. */
function monsterBlocked(s: BattleState): Set<number> {
  const blocked = new Set(s.heroes.filter((h) => !h.down).map((h) => h.tile!));
  for (const q of s.squads ?? []) if (squadUp(q)) blocked.add(q.tile);
  for (const sh of s.shards ?? []) if (sh.hp > 0) blocked.add(sh.tile);
  for (const t of s.trapped ?? []) if (t.fate === 'waiting') blocked.add(t.tile);
  for (const c of s.cameras ?? []) blocked.add(c);
  return blocked;
}

/**
 * R64: the monster's own way of moving (owner's picks, 17 Dec), as the tile it
 * walks to, or undefined to walk straight at its prey as before.
 * - Solvent plays for the laugh track: hit since its last walk, it backs off,
 *   toward its Greylings (with none on the board it fights as before).
 * - Gargolem walks one tile a round and never backs off (see `steps`).
 * - Inklash keeps its distance, two tiles off the hero it wants (one with an
 *   ally beside them, to swap the pair), and blinks a tile away when hit.
 * - Loopwyrm circles in to flank and keeps out of the cameras' rows and columns.
 * - Achrom hangs back while his Greylings hold the line (MONSTER_WAYS.achromGuard
 *   or more standing): one tile a round. With fewer, he steps in at full stride.
 */
function monsterWay(fight: FightDef, s: BattleState, target: HeroState, steps: number): number | undefined {
  const m = s.monster;
  const here = m.tile!;
  const hit = m.lastHp !== undefined && m.hp < m.lastHp;
  const heroes = s.heroes.filter((h) => !h.down);
  const away = (t: number): number => Math.min(...heroes.map((h) => distance(h.tile!, t)));
  const pick = (reach: number, score: (t: number) => number): number => {
    let best = here;
    for (const t of reachable(setOf(fight)!.heights, here, reach, monsterBlocked(s))) if (score(t) < score(best)) best = t;
    return best;
  };
  switch (m.id) {
    case 'laugh-track': {
      const greys = (s.squads ?? []).filter(squadUp).map((q) => q.tile);
      if (!hit || greys.length === 0) return undefined;
      const near = (t: number): number => (greys.length ? Math.min(...greys.map((g) => distance(g, t))) : 0);
      return pick(steps, (t) => -Math.min(away(t), MONSTER_WAYS.backOff) * 10 + near(t));
    }
    case 'static':
      if (hit) return pick(1, (t) => -away(t));
      return pick(steps, (t) => Math.abs(distance(t, target.tile!) - MONSTER_WAYS.inkRange) * 10 + distance(t, here));
    case 'rerun': {
      const cams = (s.cameras ?? []).filter((_, n) => (s.cameraHp?.[n] ?? 0) > 0);
      const seen = (t: number): number => (cams.some((c) => tileX(c) === tileX(t) || tileY(c) === tileY(t)) ? 1 : 0);
      return pick(steps, (t) => distance(t, target.tile!) * 4 + seen(t) * MONSTER_WAYS.cameraShy);
    }
    case 'achrom':
      if ((s.squads ?? []).filter(squadUp).length < MONSTER_WAYS.achromGuard) return undefined;
      return pick(MONSTER_WAYS.achromSteps, (t) => distance(t, target.tile!));
    default:
      return undefined;
  }
}

/** The monster walks up to its steps toward the nearest hero and turns to face them. R64: each monster in its own way (monsterWay). */
function stalk(fight: FightDef, s: BattleState): void {
  const target = (s.monster.id === 'static' ? pairedHero(s) : undefined) ?? nearestHero(s);
  if (s.monster.pinned) {
    // R42 Pin Down: it holds its ground this round, but still turns to its prey.
    delete s.monster.pinned;
    if (target) s.monster.facing = facingToward(s.monster.tile!, target.tile!);
    s.monster.lastHp = s.monster.hp;
    return;
  }
  if (!target) return;
  const heights = setOf(fight)!.heights;
  const blocked = monsterBlocked(s);
  const steps = s.monster.id === 'recap' ? MONSTER_WAYS.golemSteps : GRID.monsterMove;
  const dest = monsterWay(fight, s, target, steps);
  let at = s.monster.tile!;
  const path = dest === undefined ? [] : pathTo(heights, at, dest, steps, blocked);
  for (let k = 0; k < steps; k++) {
    const next = dest === undefined ? stepToward(heights, at, target.tile!, blocked) : (path[k] ?? -1);
    if (next < 0) break;
    s.monster.facing = facingToward(at, next);
    at = next;
    s.monster.tile = at;
    overwatch(fight, s);
    if (s.monster.hp <= 0) return;
  }
  s.monster.tile = at;
  s.monster.facing = facingToward(at, target.tile!);
  s.monster.lastHp = s.monster.hp;
}

/**
 * R40.4: every hero on overwatch who could now strike the monster, or shoot it
 * down a clear row or column, takes the shot (chance less OVERWATCH.penalty), once a round.
 */
function overwatch(fight: FightDef, s: BattleState): void {
  for (const h of s.heroes) {
    if (!h.watch || h.down || s.monster.hp <= 0) continue;
    const at = s.monster.tile!;
    const close = canStrike(fight, s, h);
    const dir = facingToward(h.tile!, at);
    const line = weaponPath(fight, s, h, dir);
    const lined = (tileX(h.tile!) === tileX(at) || tileY(h.tile!) === tileY(at)) && line.what === 'monster';
    if (!close && !lined) continue;
    h.watch = false;
    if (!close) singe(fight, s, h, line.passed);
    const penalty = hasSkill(fight, h, 'hair-trigger') ? 0 : OVERWATCH.penalty;
    const chance = (close ? hitChance(fight, s, h, 'strike') : blasterChance(fight, s, h, distance(h.tile!, at), line.passed.length)) - penalty;
    const [r, rng] = nextInt(s.rng, 100);
    s.rng = rng;
    if (r >= chance) {
      s.events.push({ e: 'overwatch', hero: colourIndex(h), at, dmg: 0 });
      continue;
    }
    const [lo, hi] = close ? (h.morphed ? TUNING.strikeMorphed : TUNING.strikeUnmorphed) : h.morphed ? BLASTER.morphed : BLASTER.unmorphed;
    const angle = angleTo(s, h);
    const extra = close ? strikeBonus(fight, s, h) : shotBonus(fight, h) + weaponBonus(h);
    const dmg = hitMonster(s, maskDamage(fight, flankDamage(panelDamage(s, h, Math.max(1, roll(s, lo, hi) + extra)), angle), angle));
    s.events.push({ e: 'overwatch', hero: colourIndex(h), at, dmg });
    addRatings(s, OVERWATCH.ratings, 'overwatch');
  }
}

/** R40.3: what a bolt fired from `from` along `dir` meets first, within `range` tiles: a unit, a crate (a tile higher than the one before), or nothing. */
export interface BoltHit {
  /** The tile it stopped on (the last tile in range on 'none'; -1 when it could not leave the tile). */
  at: number;
  what: 'monster' | 'hero' | 'squad' | 'shard' | 'camera' | 'crate' | 'none';
  /** The squad, shard, camera or hero's colour index, where there is one. */
  k: number;
  dist: number;
}
export function boltPath(fight: FightDef, s: BattleState, from: number, dir: Facing, range: number, path?: readonly number[], skip?: HeroState, skipHeroes?: ReadonlySet<number>): BoltHit {
  const h = setOf(fight)!.heights;
  let prev = from;
  let last = -1;
  const tiles = path ?? Array.from({ length: range }, () => -2);
  for (let n = 0; n < tiles.length; n++) {
    const t = path ? tiles[n]! : stepFrom(prev, dir);
    if (t < 0) break;
    const dist = n + 1;
    if (t === s.monster.tile && monsterUp(s)) return { at: t, what: 'monster', k: -1, dist };
    const hero = s.heroes.find((x) => !x.down && x.tile === t && x.colour !== skip?.colour && !skipHeroes?.has(colourIndex(x)));
    if (hero) return { at: t, what: 'hero', k: colourIndex(hero), dist };
    const q = s.squads?.findIndex((x) => squadUp(x) && x.tile === t) ?? -1;
    if (q >= 0) return { at: t, what: 'squad', k: q, dist };
    const sh = s.shards?.findIndex((x) => x.hp > 0 && x.tile === t) ?? -1;
    if (sh >= 0) return { at: t, what: 'shard', k: sh, dist };
    const cam = s.cameras?.findIndex((c, i) => c === t && (s.cameraHp?.[i] ?? 0) > 0) ?? -1;
    if (cam >= 0) return { at: t, what: 'camera', k: cam, dist };
    if (h[t]! > h[prev]!) return { at: t, what: 'crate', k: -1, dist };
    prev = t;
    last = t;
  }
  return { at: last, what: 'none', k: -1, dist: 0 };
}

/** R40.3: a blaster's chance to hit the monster `dist` tiles off: a strike's chance, less BLASTER.fallOff a tile past the second (R62: and WEAPON.pastAlly for each ally the shot passes). */
export function blasterChance(fight: FightDef, s: BattleState, hero: HeroState, dist: number, passed = 0): number {
  const fall = hasSkill(fight, hero, 'deadeye') ? 0 : Math.max(0, dist - 2) * BLASTER.fallOff;
  const aim = hasSkill(fight, hero, 'steady-aim') ? JOB_TUNING.steadyAim : 0;
  return Math.max(GRID.chanceMin, Math.min(GRID.chanceMax, hitChance(fight, s, hero, 'strike') - fall + aim - passed * WEAPON.pastAlly));
}

/** R42: how far a hero's blaster reaches (a Sharpshooter's a tile further). */
export const blasterRange = (fight: FightDef | undefined, hero: HeroState): number => WEAPONS[weaponOf(hero)].range + (jobOf(fight, hero) === 'gunner' ? JOB_TUNING.gunnerRange : 0);

/** R62: the weapon a hero carries: their own, by colour (a retuned suit does not change it). */
export const weaponOf = (hero: HeroState): WeaponId => WEAPON_OF[colourIndex(hero)]!;

/** R62: what a hero's weapon adds to the blaster's roll: its own `dmg`, and the Kiln Torch's `low` at half HP or less. */
export function weaponBonus(hero: HeroState): number {
  const w = weaponOf(hero);
  return WEAPONS[w].dmg + (w === 'torch' && hero.hp * 2 <= hero.maxHp ? WEAPON.low : 0);
}

/**
 * R62: where a hero's weapon shot goes along `dir`: like a bolt, except the
 * Afterglow Lens and the Seedcase Mortar pass over heroes (listed in `passed`);
 * cameras and crates still block them. Both stop at the first foe.
 */
export function weaponPath(fight: FightDef, s: BattleState, hero: HeroState, dir: Facing): BoltHit & { passed: number[] } {
  const w = weaponOf(hero);
  const range = blasterRange(fight, hero);
  if (w !== 'lens' && w !== 'mortar') return { ...boltPath(fight, s, hero.tile!, dir, range), passed: [] };
  const passed: number[] = [];
  const skip = new Set<number>([colourIndex(hero)]);
  for (let tries = 0; tries < 5; tries++) {
    const b = boltPath(fight, s, hero.tile!, dir, range, undefined, undefined, skip);
    if (b.what !== 'hero') return { ...b, passed };
    skip.add(b.k);
    passed.push(b.k);
  }
  return { at: -1, what: 'none', k: -1, dist: 0, passed };
}

/** R42: the nearest a blaster shot may be fired, in tiles (Point Blank: next to you). */
export const blasterMin = (fight: FightDef | undefined, hero: HeroState): number => (hasSkill(fight, hero, 'point-blank') ? 1 : 2);

/** R40.3: the blaster shots a hero could take: each row or column whose first thing, 2 to BLASTER.range tiles off, is the monster, a squad or a shard. */
export function shotsFor(fight: FightDef, s: BattleState, hero: HeroState): BattleInput[] {
  const out: BattleInput[] = [];
  for (const dir of [0, 1, 2, 3] as const) {
    const b = weaponPath(fight, s, hero, dir);
    if (b.dist < blasterMin(fight, hero)) continue;
    if (b.what === 'monster' || b.what === 'squad' || b.what === 'shard') out.push({ hero: colourIndex(hero), act: 'shoot', dir });
  }
  return out;
}

/**
 * R40.3, R62: fires a hero's weapon. On the monster it rolls to hit; a squad's
 * front body and a shard always take it. Then the weapon's own effect: the
 * Kiln Torch burns the next thing behind for half and shoves, the Undertow Reel
 * pulls, the Encore Sparkler arcs to everything beside, the Seedcase Mortar
 * shoves the monster away from where it lands beside it, the Afterglow Lens braces the
 * heroes it passed; the others shove the monster along the line.
 */
function shoot(fight: FightDef, s: BattleState, hero: HeroState, dir: Facing): void {
  const me = colourIndex(hero);
  const w = weaponOf(hero);
  const b = weaponPath(fight, s, hero, dir);
  const [lo, hi] = hero.morphed ? BLASTER.morphed : BLASTER.unmorphed;
  const raw = Math.max(1, roll(s, lo, hi) + shotBonus(fight, hero) + weaponBonus(hero));
  const ff = fight.friendlyFire !== false;
  singe(fight, s, hero, b.passed);
  for (const k of b.passed) {
    const ally = s.heroes.find((x) => colourIndex(x) === k)!;
    if (w !== 'lens' || ally.guard || ally.down) continue;
    ally.guard = true;
    s.events.push({ e: 'glow', hero: me, target: k });
    addRatings(s, WEAPON.glowRatings, 'team');
  }
  let hit = true;
  if (b.what === 'squad') {
    hitSquad(s, hero, b.k, panelDamage(s, hero, raw), b.at, dir);
    rateAction(s, hero, BLASTER.ratings);
  } else if (b.what === 'shard') {
    s.events.push({ e: 'shoot', hero: me, from: hero.tile!, at: b.at, dir, what: 'shard', dmg: Math.min(raw, s.shards![b.k]!.hp) });
    strikeShard(fight, s, hero, b.k, raw);
  } else {
    const chance = blasterChance(fight, s, hero, b.dist, b.passed.length);
    const [r, rng] = nextInt(s.rng, 100);
    s.rng = rng;
    if (r >= chance) {
      s.events.push({ e: 'shoot', hero: me, from: hero.tile!, at: b.at, dir, what: 'monster', dmg: 0 });
      s.events.push({ e: 'miss', hero: me });
      hit = false;
    } else {
      const angle = angleTo(s, hero);
      const dmg = hitMonster(s, maskDamage(fight, flankDamage(panelDamage(s, hero, raw), angle), angle));
      s.events.push({ e: 'shoot', hero: me, from: hero.tile!, at: b.at, dir, what: 'monster', dmg });
      rateAction(s, hero, BLASTER.ratings);
      if (s.monster.hp > 0 && hasSkill(fight, hero, 'pin')) {
        s.monster.pinned = true;
        s.events.push({ e: 'pinned', hero: me });
      }
    }
  }
  if (!hit || s.monster.hp <= 0) return;
  const half = Math.max(1, raw >> 1);
  if (w === 'torch') {
    const behind = stepFrom(b.at, dir);
    if (behind >= 0) splash(fight, s, hero, behind, half, dir, ff);
    if (b.what === 'monster' && s.monster.hp > 0) push(fight, s, hero, dir);
  } else if (w === 'reel') {
    if (b.what === 'monster') pull(fight, s, hero, dir);
  } else if (w === 'sparkler') {
    for (const n of neighbours(b.at)) splash(fight, s, hero, n, WEAPON.arc, dir, ff);
  } else if (w === 'mortar') {
    if (b.what !== 'monster' && monsterUp(s) && distance(b.at, s.monster.tile!) === 1) push(fight, s, hero, facingToward(b.at, s.monster.tile!) as Facing);
  } else if (b.what === 'monster') {
    push(fight, s, hero, dir);
  }
}

/** R62 (owner, 16 Dec): with friendly fire on, each ally a shot passes or lobs over takes WEAPON.friendly (less when braced). */
function singe(fight: FightDef, s: BattleState, hero: HeroState, passed: readonly number[]): void {
  if (fight.friendlyFire === false) return;
  for (const k of passed) {
    const ally = s.heroes.find((x) => colourIndex(x) === k)!;
    if (ally.down) continue;
    const took = braced(fight, s, ally, WEAPON.friendly);
    s.events.push({ e: 'splash', hero: colourIndex(hero), at: ally.tile!, what: 'hero', dmg: took });
    hurt(fight, s, ally, took);
  }
}

/** R62: a squad's front body takes `dmg` from a hero's shot. */
function hitSquad(s: BattleState, hero: HeroState, k: number, dmg: number, at: number, dir: Facing): void {
  const me = colourIndex(hero);
  const q = s.squads![k]!;
  const body = q.bodies.find((x) => x.fate === 'standing')!;
  const took = Math.min(body.hp, dmg);
  body.hp -= took;
  body.touched = true;
  q.grudge = me;
  if (body.hp <= 0) body.fate = 'downed';
  s.events.push({ e: 'shoot', hero: me, from: hero.tile!, at, dir, what: 'squad', dmg: took });
  s.events.push({ e: 'squad-hit', hero: me, squad: k, body: body.id, dmg: took, fate: body.fate });
  if (body.fate === 'downed') addRatings(s, GRID_RATINGS.down, 'action');
}

/**
 * R62: the Kiln Torch's burn and the Encore Sparkler's arc reach tile `t` for
 * `dmg`: the monster, a squad's front body or a shard there takes it; with
 * `friends` (friendly fire on) a hero or a camera crew there takes it too.
 */
function splash(fight: FightDef, s: BattleState, hero: HeroState, t: number, dmg: number, dir: Facing, friends = false): void {
  const me = colourIndex(hero);
  if (t === hero.tile) return;
  if (monsterUp(s) && t === s.monster.tile) {
    const took = hitMonster(s, dmg);
    s.events.push({ e: 'splash', hero: me, at: t, what: 'monster', dmg: took });
    if (weaponOf(hero) === 'sparkler') addRatings(s, WEAPON.arcRatings, 'chain');
    return;
  }
  const q = s.squads?.findIndex((x) => squadUp(x) && x.tile === t) ?? -1;
  if (q >= 0) {
    const body = s.squads![q]!.bodies.find((x) => x.fate === 'standing')!;
    const took = Math.min(body.hp, dmg);
    body.hp -= took;
    body.touched = true;
    if (body.hp <= 0) body.fate = 'downed';
    s.events.push({ e: 'splash', hero: me, at: t, what: 'squad', dmg: took });
    s.events.push({ e: 'squad-hit', hero: me, squad: q, body: body.id, dmg: took, fate: body.fate });
    if (body.fate === 'downed') addRatings(s, GRID_RATINGS.down, 'action');
    if (weaponOf(hero) === 'sparkler') addRatings(s, WEAPON.arcRatings, 'chain');
    return;
  }
  const sh = s.shards?.findIndex((x) => x.hp > 0 && x.tile === t) ?? -1;
  if (sh >= 0) {
    s.events.push({ e: 'splash', hero: me, at: t, what: 'shard', dmg: Math.min(dmg, s.shards![sh]!.hp) });
    strikeShard(fight, s, hero, sh, dmg);
    return;
  }
  if (!friends) return;
  const ally = s.heroes.find((x) => !x.down && x.tile === t && x !== hero);
  if (ally) {
    const took = braced(fight, s, ally, dmg);
    s.events.push({ e: 'splash', hero: me, at: t, what: 'hero', dmg: took });
    hurt(fight, s, ally, took);
    return;
  }
  const cam = s.cameras?.findIndex((c, i) => c === t && (s.cameraHp?.[i] ?? 0) > 0) ?? -1;
  if (cam >= 0) {
    s.events.push({ e: 'splash', hero: me, at: t, what: 'camera', dmg });
    hurtCrew(s, cam, dmg, -1);
  }
  void dir;
}

/** R62: the Undertow Reel draws the monster a tile back along the shot, toward the hero, when that tile is free and not a climb of more than one. */
function pull(fight: FightDef, s: BattleState, hero: HeroState, dir: Facing): void {
  const m = s.monster;
  const from = m.tile!;
  const back = ((dir + 2) % 4) as Facing;
  const to = stepFrom(from, back);
  const heights = setOf(fight)!.heights;
  if (to < 0 || to === hero.tile || occupied(s).has(to) || heights[to]! - heights[from]! > 1) return;
  m.tile = to;
  const [sx, sy] = [tileX(to) - tileX(from), tileY(to) - tileY(from)];
  if (m.aims) {
    m.aims = m.aims.map((aim) =>
      aim
        .map((t) => [tileX(t) + sx, tileY(t) + sy] as const)
        .filter(([ax, ay]) => onBoard(ax, ay))
        .map(([ax, ay]) => tileAt(ax, ay))
        .filter((t) => t !== to),
    );
  }
  s.events.push({ e: 'pull', hero: colourIndex(hero), from, to });
  addRatings(s, PUSH.ratings, 'push');
}

/** The monster marks the tiles its next attacks will hit, one aim per attack, each at a hero picked from the battle's generator. */
function takeAim(fight: FightDef, s: BattleState, was = s.monster.tile!): void {
  const from = s.monster.tile!;
  const standing = s.heroes.filter((h) => !h.down);
  const aims: number[][] = [];
  const cams = cameraTargets(fight, s);
  const firstCam = fight.monster.attacks - cams.length;
  const shots: number[] = [];
  for (let k = 0; k < fight.monster.attacks && standing.length > 0; k++) {
    const camera = k >= firstCam ? cams[k - firstCam]! : -1;
    // R64: Gargolem slams every tile around it when two or more heroes crowd it.
    if (k === 0 && fight.monster.gimmick === 'recap' && standing.filter((h) => distance(h.tile!, from) === 1).length >= 2) {
      aims.push(neighbours(from).sort((a, b) => a - b));
      continue;
    }
    const t = camera >= 0 ? camera : standing[roll(s, 0, standing.length - 1)]!.tile!;
    const d = facingToward(from, t);
    if (k >= fight.monster.attacks - (fight.monster.shots ?? 0)) {
      // R40.5: a shot runs out from the monster down a row or a column with a hero (or, on a camera round, the camera) first in line, in flight order.
      const lines = ([0, 1, 2, 3] as const).filter((dir) => {
        const b = boltPath(fight, s, from, dir, 5);
        return camera >= 0 && t === camera ? b.what === 'camera' : b.what === 'hero';
      });
      if (lines.length > 0) {
        const dir = lines[roll(s, 0, lines.length - 1)]!;
        const line: number[] = [];
        for (let at = stepFrom(from, dir); at >= 0; at = stepFrom(at, dir)) line.push(at);
        shots.push(aims.length);
        aims.push(line);
        continue;
      }
    }
    let tiles: number[];
    switch (fight.monster.pattern ?? 'single') {
      case 'single':
        tiles = [t];
        break;
      case 'line':
        tiles = [stepFrom(t, ((d + 2) % 4) as Facing), t, stepFrom(t, d)];
        break;
      case 'cross':
        tiles = [t, ...neighbours(t)];
        break;
      case 'cone':
        tiles = [t, stepFrom(t, d), stepFrom(t, ((d + 1) % 4) as Facing), stepFrom(t, ((d + 3) % 4) as Facing)];
        break;
      case 'pair': {
        const other = standing.length > 1 ? standing.filter((h) => h.tile !== t)[roll(s, 0, standing.length - 2)]!.tile! : t;
        tiles = other === t ? [t] : [t, other];
        break;
      }
    }
    aims.push([...new Set(tiles.filter((x) => x >= 0 && x !== from))].sort((a, b) => a - b));
  }
  s.monster.aims = aims;
  if (shots.length) s.monster.shots = shots;
  else delete s.monster.shots;
  s.events.push({ e: 'stalk', from: was, to: from, aims: aims.map((a) => [...a]) });
}

/**
 * R40.2: the cameras the monster aims its last attacks at this round, nearest
 * first (the first on a tie): one every round when it attacks two or more
 * times, every other round when it attacks once. R49.1: a monster with three
 * or more attacks aims two at the crews while three or more cameras roll, so
 * more crews on the board are more to protect, not more to spare.
 */
function cameraTargets(fight: FightDef, s: BattleState): number[] {
  const cams = (s.cameras ?? []).filter((_, k) => (s.cameraHp?.[k] ?? 0) > 0);
  if (cams.length === 0) return [];
  // R49.3: the Greylings' ringleader goes for the crew of five; the Greylings themselves go for the cameras.
  if (fight.monster.id === 'extras') return [];
  if (fight.monster.attacks < 2 && s.round % 2 === 1) return [];
  const n = fight.monster.attacks >= 3 && cams.length >= 3 ? 2 : 1;
  const m = s.monster.tile!;
  return [...cams].sort((a, b) => distance(a, m) - distance(b, m) || a - b).slice(0, n);
}

/** R40.2: takes points off the show (never below 0). Returns what it took. */
function loseRatings(s: BattleState, points: number): number {
  const lost = Math.min(s.ratings, points);
  s.ratings -= lost;
  return lost;
}

/**
 * R40.3: a strike that landed from behind or from higher ground shoves the
 * monster one step away from the striker, and its shown aims slide with it. A
 * crate too high to climb, the board's edge, a hero, a camera, a squad or a
 * shard stops it: it stays put and takes the slam (and so does a squad's front
 * body or a shard it hit).
 */
function push(fight: FightDef, s: BattleState, hero: HeroState, dir?: Facing): void {
  const m = s.monster;
  const from = m.tile!;
  const dx = Math.sign(tileX(from) - tileX(hero.tile!));
  const dy = Math.sign(tileY(from) - tileY(hero.tile!));
  // Straight away from the striker: along the longer side, rows on a tie (R40.3: a bolt shoves along its own line).
  const [sx, sy] =
    dir !== undefined
      ? ([[0, -1], [1, 0], [0, 1], [-1, 0]] as const)[dir]!
      : Math.abs(tileY(from) - tileY(hero.tile!)) >= Math.abs(tileX(from) - tileX(hero.tile!))
        ? [0, dy]
        : [dx, 0];
  const x = tileX(from) + sx;
  const y = tileY(from) + sy;
  const heights = setOf(fight)!.heights;
  const me = colourIndex(hero);
  let slam = 0;
  if (!onBoard(x, y)) {
    slam = PUSH.slam;
  } else {
    const to = tileAt(x, y);
    const q = s.squads?.find((sq) => squadUp(sq) && sq.tile === to);
    const sh = s.shards?.find((h) => h.hp > 0 && h.tile === to);
    if (q) {
      const body = q.bodies.find((b) => b.fate === 'standing')!;
      body.hp = Math.max(0, body.hp - PUSH.slam);
      body.touched = true;
      if (body.hp === 0) body.fate = 'downed';
      slam = PUSH.slam;
    } else if (sh) {
      sh.hp = Math.max(0, sh.hp - PUSH.slam);
      slam = PUSH.slam;
    } else if (occupied(s).has(to) || heights[to]! - heights[from]! > 1) {
      slam = PUSH.slam;
    } else {
      m.tile = to;
      if (m.aims) {
        m.aims = m.aims.map((aim) =>
          aim
            .map((t) => [tileX(t) + sx, tileY(t) + sy] as const)
            .filter(([ax, ay]) => onBoard(ax, ay))
            .map(([ax, ay]) => tileAt(ax, ay))
            .filter((t) => t !== to),
        );
      }
      s.events.push({ e: 'push', hero: me, from, to, slam: 0 });
      addRatings(s, PUSH.ratings, 'push');
      return;
    }
  }
  if (slam) hitMonster(s, slam);
  s.events.push({ e: 'push', hero: me, from, to: from, slam });
  addRatings(s, PUSH.ratings, 'push');
}

function win(fight: FightDef, s: BattleState, blow: Blow): void {
  s.outcome = 'won';
  const crowd = AUDIENCE_FLAIR_BONUS * fight.audience;
  if (blow === 'mix') addRatings(s, RATINGS.flairMix + crowd, 'flair');
  if (blow === 'finale') addRatings(s, RATINGS.flairFinale + crowd, 'flair');
  winBonuses(s);
  s.events.push({ e: 'won' });
}

/** One attack. A distraction draws only the first attack of the round. */
function monsterAttack(fight: FightDef, s: BattleState): void {
  const m = s.monster;
  const distractedBy = m.distractedBy;
  m.distractedBy = -1;
  const standing = s.heroes.filter((h) => !h.down);
  const distractor = standing.find((h) => colourIndex(h) === distractedBy);
  const target = distractor ?? standing[roll(s, 0, standing.length - 1)]!;
  let dmg = roll(s, fight.monster.hit[0], fight.monster.hit[1]);
  if (distractor) dmg = halve(dmg);
  if (target.morphed) dmg = halve(dmg);
  if (m.shield > 0) {
    m.shield -= 1;
    dmg = halve(dmg);
    s.events.push({ e: 'shielded', dmg });
  }
  hurt(fight, s, target, dmg);
}

/** Damage from a hero, doubled once by Lilac Lock. Returns what was dealt. */
function hitMonster(s: BattleState, dmg: number): number {
  let d = dmg;
  if (s.monster.exposed) {
    s.monster.exposed = false;
    d *= 2;
  }
  s.monster.hp = Math.max(0, s.monster.hp - d);
  return d;
}

function heal(hero: HeroState, amount: number): number {
  const gained = Math.min(amount, hero.maxHp - hero.hp);
  hero.hp += gained;
  return gained;
}

function hurt(fight: FightDef, s: BattleState, hero: HeroState, dmg: number, aim?: number): void {
  const c = colourIndex(hero);
  hero.hp -= dmg;
  s.events.push(aim === undefined ? { e: 'monster-hit', target: c, dmg } : { e: 'monster-hit', target: c, dmg, aim });
  if (hero.hp > 0) return;
  if (hero.morphed) {
    hero.morphed = false;
    hero.hp = hasSkill(fight, hero, 'iron-suit') ? JOB_TUNING.ironSuitHp : TUNING.suitBreakHp;
    s.events.push({ e: 'suit-break', hero: c });
  } else if (hasSkill(fight, hero, 'second-wind') && !hero.used?.includes('second-wind')) {
    // R42 Second Wind: once a fight, still standing on 1 HP.
    hero.hp = 1;
    hero.used = [...(hero.used ?? []), 'second-wind'];
    s.events.push({ e: 'second-wind', hero: c });
  } else {
    hero.hp = 0;
    hero.down = true;
    s.events.push({ e: 'down', hero: c });
  }
}

const halve = (n: number): number => Math.max(1, n >> 1);

/** R42: what a strike adds from the crew's skills: a Brawler's 2, Last Stand, and a standing medic's Rally. */
export function strikeBonus(fight: FightDef | undefined, s: BattleState, hero: HeroState): number {
  let n = jobOf(fight, hero) === 'brawler' ? JOB_TUNING.brawlerStrike : 0;
  if (hasSkill(fight, hero, 'last-stand') && hero.hp * 4 <= hero.maxHp) n += JOB_TUNING.lastStand;
  if (s.heroes.some((h) => !h.down && hasSkill(fight, h, 'rally'))) n += JOB_TUNING.rally;
  return n;
}

/** R42: what a blaster shot adds: Heavy Rounds and Last Stand. */
export function shotBonus(fight: FightDef | undefined, hero: HeroState): number {
  let n = hasSkill(fight, hero, 'heavy-rounds') ? JOB_TUNING.heavyRounds : 0;
  if (hasSkill(fight, hero, 'last-stand') && hero.hp * 4 <= hero.maxHp) n += JOB_TUNING.lastStand;
  return n;
}

/** R42: how far a hero's heal reaches on the board (a Stage Medic's a tile further). */
export const healReach = (fight: FightDef | undefined, hero: HeroState): number => GRID.healReach + (jobOf(fight, hero) === 'medic' ? JOB_TUNING.medicReach : 0);

/** R42 Revive: whether this hero could lift that downed one (nothing standing on them). */
export function canRevive(fight: FightDef | undefined, s: BattleState, hero: HeroState, target: HeroState): boolean {
  if (!target.down || !hasSkill(fight, hero, 'revive')) return false;
  return target.tile === undefined || target.tile !== s.monster.tile;
}

/**
 * A blow on a hero, after their brace: half when braced (a quarter with
 * Overguard), and half when a braced Bodyguard with Shield Wall stands next to them.
 */
function braced(fight: FightDef, s: BattleState, hero: HeroState, dmg: number): number {
  let d = dmg;
  if (hero.guard) d = halve(d);
  if (hero.guard && hasSkill(fight, hero, 'overguard')) d = halve(d);
  const wall = onGrid(s) && s.heroes.some((h) => h !== hero && !h.down && h.guard && hasSkill(fight, h, 'shield-wall') && distance(h.tile!, hero.tile!) === 1);
  if (wall) d = halve(d);
  return d;
}

/** R42 Riposte: a braced hero still standing after the monster's blow hits back. */
function riposte(fight: FightDef, s: BattleState, hero: HeroState): void {
  if (hero.down || !hero.guard || s.monster.hp <= 0 || !hasSkill(fight, hero, 'riposte')) return;
  const dmg = hitMonster(s, JOB_TUNING.riposte);
  s.events.push({ e: 'riposte', hero: colourIndex(hero), dmg });
}

/** R42 Field Dressing: at the end of the round each standing medic with it patches up the heroes next to them. */
function fieldDressing(fight: FightDef, s: BattleState): void {
  if (!onGrid(s)) return;
  for (const m of s.heroes) {
    if (m.down || !hasSkill(fight, m, 'field-dressing')) continue;
    for (const h of s.heroes) {
      if (h === m || h.down || distance(h.tile!, m.tile!) !== 1) continue;
      const amount = heal(h, JOB_TUNING.fieldDressing);
      if (amount > 0) s.events.push({ e: 'heal', hero: colourIndex(m), target: colourIndex(h), amount });
    }
  }
}

/** An inclusive integer roll from the state's own generator. */
function roll(s: BattleState, lo: number, hi: number): number {
  const [v, rng] = nextInt(s.rng, hi - lo + 1);
  s.rng = rng;
  return lo + v;
}

function clone(s: BattleState): BattleState {
  return {
    ...s,
    mixesUsed: [...s.mixesUsed],
    ...(s.recapReel ? { recapReel: [...s.recapReel] } : {}),
    ...(s.reel ? { reel: [...s.reel] } : {}),
    ...(s.freshMixes ? { freshMixes: [...s.freshMixes] } : {}),
    heroes: s.heroes.map((h) => ({ ...h })),
    monster: { ...s.monster, ...(s.monster.aims ? { aims: s.monster.aims.map((a) => [...a]) } : {}), ...(s.monster.shots ? { shots: [...s.monster.shots] } : {}) },
    ...(s.squads ? { squads: s.squads.map((q) => ({ ...q, bodies: q.bodies.map((b) => ({ ...b })) })) } : {}),
    ...(s.grey ? { grey: [...s.grey] } : {}),
    ...(s.wax ? { wax: [...s.wax] } : {}),
    ...(s.shards ? { shards: s.shards.map((sh) => ({ ...sh })) } : {}),
    ...(s.trapped ? { trapped: s.trapped.map((t) => ({ ...t })) } : {}),
    ...(s.cameras ? { cameras: [...s.cameras] } : {}),
    ...(s.cameraHp ? { cameraHp: [...s.cameraHp] } : {}),
    events: s.events.map((e) => ({ ...e })) as BattleEvent[],
  };
}
