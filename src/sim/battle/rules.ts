import { IllegalInput, type Rules } from '../core';
import { nextInt, seedRng } from '../rng';
import { onReel, roundEndGimmick } from './gimmicks';
import { SETS, angleOf, distance, facingToward, neighbours, panelOf, reachable, stepFrom, stepToward, type Facing, type StageSet } from './grid';
import { mixFor, type MixDef } from './mixes';
import { addRatings, battleScore, laughTrackGimmick, rateAction, watchComeback, winBonuses } from './ratings';
import { ACHROM, AUDIENCE_FLAIR_BONUS, BATTLE_VERSION, GRID, GRID_RATINGS, MIX, PANELS, RATINGS, SHARDS, SQUAD, THROW, TUNING } from './tuning';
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
export function initBattle(fight: FightDef, seed: number, suited: readonly Colour[] = []): BattleState {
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
    heroes: fight.heroes.filter((c) => (fight.arrivals?.[c] ?? 1) <= 1).map((c) => ({ ...newHero(c), morphed: suited.includes(c) })),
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
    for (const h of state.heroes) h.tile = startTile(set, state, h.colour);
    if (fight.squads?.length) {
      state.squads = fight.squads.map((unit, k) => ({
        unit,
        tile: set.squadStart[k]!,
        facing: 2,
        bodies: [0, 1, 2].map((b) => ({ id: unit * 3 + b, hp: SQUAD.bodyHp, fate: 'standing' as const })),
      }));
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

/** The fight's stage set, or undefined for a fight with no board. */
export const setOf = (fight: FightDef): StageSet | undefined => (fight.set ? SETS[fight.set] : undefined);

/** Whether a state is a grid fight's (R8). */
export const onGrid = (s: BattleState): boolean => s.monster.tile !== undefined;

/** The tiles a unit cannot end a move on: every hero's and the monster's. */
export function occupied(s: BattleState): Set<number> {
  const out = new Set<number>();
  for (const h of s.heroes) if (h.tile !== undefined) out.add(h.tile);
  if (s.monster.tile !== undefined) out.add(s.monster.tile);
  for (const q of s.squads ?? []) if (squadUp(q)) out.add(q.tile);
  for (const sh of s.shards ?? []) if (sh.hp > 0) out.add(sh.tile);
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

/** The tiles a ready hero may walk to now: through allies, never onto them, never through the monster; wax stops a walk (R8.12). */
export function movesFor(fight: FightDef, s: BattleState, hero: HeroState): number[] {
  const set = setOf(fight);
  if (!set || hero.tile === undefined || hero.moved || hero.acted || hero.down) return [];
  const wax = new Set(s.wax ?? []);
  const allies = new Set(s.heroes.filter((h) => h !== hero && h.tile !== undefined).map((h) => h.tile!));
  return reachable(set.heights, hero.tile, moveRange(hero), occupied(s), allies, wax);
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
      if (b.hp === 0) b.fate = 'downed';
      bodies.push(b.id);
    }
  }
  const monster = panelOf(s.monster.tile!) === colour ? hitMonster(s, SHARDS.chainMonster) : 0;
  s.events.push({ e: 'shatter', shard: k, colour, tiles, bodies, monster });
  addRatings(s, SHARDS.chainRatings, 'chain');
  return s.monster.hp <= 0;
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
  if (body.hp <= 0) body.fate = 'downed';
  q.facing = facingToward(q.tile, hero.tile!);
  s.events.push({ e: 'squad-hit', hero: me, squad: k, body: body.id, dmg, fate: body.fate });
  rateAction(s, hero, RATINGS.strike);
  if (body.fate === 'downed') addRatings(s, GRID_RATINGS.down, 'action');
}

/**
 * R8.5: the squads' turn, after the monster's: a squad next to a hero hits them
 * once for each body standing (halved in a suit or braced); otherwise it walks
 * toward the nearest hero and drains the tile it left to grey.
 */
function squadsAct(fight: FightDef, s: BattleState): void {
  const heights = setOf(fight)!.heights;
  s.squads?.forEach((q, k) => {
    if (!squadUp(q)) return;
    const standing = s.heroes.filter((h) => !h.down);
    if (standing.length === 0) return;
    const next = standing.find((h) => distance(h.tile!, q.tile) === 1);
    if (next) {
      let dmg = 0;
      for (const b of q.bodies) if (b.fate === 'standing') dmg += roll(s, SQUAD.hit[0], SQUAD.hit[1]);
      if (next.morphed) dmg = halve(dmg);
      if (next.guard) dmg = halve(dmg);
      q.facing = facingToward(q.tile, next.tile!);
      s.events.push({ e: 'squad-attack', squad: k, target: colourIndex(next), dmg });
      hurt(s, next, dmg);
      return;
    }
    const goal = standing.reduce((a, h) => (distance(h.tile!, q.tile) < distance(a.tile!, q.tile) ? h : a));
    const blocked = occupied(s);
    const from = q.tile;
    let at = from;
    for (let n = 0; n < SQUAD.move; n++) {
      const step = stepToward(heights, at, goal.tile!, blocked);
      if (step < 0) break;
      at = step;
    }
    if (at === from) return;
    q.tile = at;
    q.facing = facingToward(at, goal.tile!);
    if (!s.grey!.includes(from)) s.grey!.push(from);
    s.events.push({ e: 'squad-move', squad: k, from, to: at });
  });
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
  return distance(hero.tile!, s.monster.tile!) <= strikeReach(fight, hero.tile!, s.monster.tile!);
}

function newHero(colour: Colour): HeroState {
  return { colour, hp: TUNING.heroHp, maxHp: TUNING.heroHp, morphed: false, down: false, acted: false };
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
  const out = readyHeroes(state).flatMap((hero) => actionsFor(state, hero));
  const lead = readyHeroes(state)[0];
  if (lead && finaleReady(state)) out.push({ hero: colourIndex(lead), act: 'finale' });
  return out;
}

/**
 * A grid fight's inputs: a hero who has moved must act next; otherwise any
 * ready hero may walk (once a round) or act. The fight is found from the state
 * when the caller does not pass it.
 */
function gridInputs(state: BattleState, fight: FightDef): BattleInput[] {
  if (state.outcome !== 'ongoing') return [];
  const moving = state.moving ?? -1;
  if (moving >= 0) return actionsFor(state, state.heroes.find((h) => colourIndex(h) === moving)!, fight);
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
  if (fight.set) gridFights.set(fight.id, fight);
}
function gridFight(state: BattleState): FightDef {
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
  if (f) state.shards?.forEach((sh, k) => canStrikeShard(f, hero, sh) && out.push({ hero: me, act: 'strike', target: k + 3 }));
  if (!hero.morphed && state.meter >= TUNING.morphCost) out.push({ hero: me, act: 'morph' });
  out.push({ hero: me, act: 'play' }, { hero: me, act: 'distract' });
  if (f) out.push({ hero: me, act: 'guard' });
  if (f) out.push(...throwsFor(f, state, hero));
  for (const h of state.heroes) {
    if (h.down || h.hp >= h.maxHp) continue;
    if (f && distance(hero.tile!, h.tile!) > GRID.healReach) continue;
    out.push({ hero: me, act: 'heal', target: colourIndex(h) });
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
    for (const to of spots) out.push({ hero: me, act: 'throw', who: 5 + k, to });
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
  const q = s.squads![who - 5]!;
  s.events.push({ e: 'throw', hero: me, who, from: q.tile, to, dmg: THROW.squadDmg });
  q.tile = to;
  for (const b of q.bodies) {
    if (b.fate !== 'standing') continue;
    b.hp = Math.max(0, b.hp - THROW.squadDmg);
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
  return `${String(raw.hero)}:${String(raw.act)}:${String(raw.target ?? raw.partner ?? raw.to ?? '')}`;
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
    s.events.push({ e: 'move', hero: me, from: hero.tile!, to: input.to });
    if (aimedAt(s, hero.tile!) && !aimedAt(s, input.to)) addRatings(s, GRID_RATINGS.dodge, 'dodge');
    hero.tile = input.to;
    hero.moved = true;
    s.moving = me;
    rescueAt(s, hero, input.to);
    return s;
  }
  if (s.moving !== undefined) s.moving = -1;

  switch (input.act) {
    case 'strike': {
      const [lo, hi] = hero.morphed ? TUNING.strikeMorphed : TUNING.strikeUnmorphed;
      if (input.target && input.target >= 3) {
        strikeShard(fight, s, hero, input.target - 3, roll(s, lo, hi));
        break;
      }
      if (input.target) {
        strikeSquad(fight, s, hero, input.target - 1, panelDamage(s, hero, roll(s, lo, hi)));
        break;
      }
      const angle = onGrid(s) ? gridAttack(fight, s, hero, 'strike') : 'front';
      if (angle === null) break;
      const dmg = hitMonster(s, maskDamage(fight, flankDamage(panelDamage(s, hero, roll(s, lo, hi)), angle), angle));
      s.events.push({ e: 'strike', hero: me, dmg });
      rateAction(s, hero, RATINGS.strike);
      if (onGrid(s)) teamUp(s, hero, dmg);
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
      if (hero.morphed && s.recapPoses !== undefined) s.recapPoses += 1;
      rateAction(s, hero, hero.morphed ? RATINGS.pose : RATINGS.play);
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
    case 'distract':
      s.monster.distractedBy = me;
      s.events.push({ e: 'distract', hero: me });
      rateAction(s, hero, RATINGS.distract);
      break;
    case 'heal': {
      const target = s.heroes.find((h) => colourIndex(h) === input.target)!;
      const amount = heal(target, TUNING.heal);
      s.events.push({ e: 'heal', hero: me, target: input.target, amount });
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
  hero.acted = true;

  if (s.monster.hp <= 0) {
    win(fight, s, blow);
    return s;
  }
  if (readyHeroes(s).length === 0) endRound(fight, s);
  return s;
}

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
  if (s.monster.burn > 0) {
    s.monster.burn -= 1;
    const dmg = Math.min(s.monster.hp, s.monster.burnDmg);
    s.monster.hp -= dmg;
    s.events.push({ e: 'burn', dmg });
    if (s.monster.hp <= 0) {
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
    strikeAims(fight, s);
  } else {
    for (let k = 0; k < fight.monster.attacks && s.heroes.some((h) => !h.down); k++) monsterAttack(fight, s);
  }
  if (s.squads && s.heroes.some((h) => !h.down)) squadsAct(fight, s);
  greyTrapped(s);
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
    if (h.guard) h.guard = false;
  }
  s.events.push({ e: 'round', round: s.round, meter: s.meter });
  for (const colour of fight.heroes) {
    if (fight.arrivals?.[colour] !== s.round || s.heroes.some((h) => h.colour === colour)) continue;
    const arriving = newHero(colour);
    if (s.arriveSuited?.includes(colour)) arriving.morphed = true;
    const worn = s.heroes.map(suitOf);
    if (worn.includes(colourIndex(arriving))) arriving.suit = COLOURS.findIndex((_, c) => !worn.includes(c));
    const set = setOf(fight);
    if (set) arriving.tile = startTile(set, s, colour);
    s.heroes.push(arriving);
    s.heroes.sort((a, b) => colourIndex(a) - colourIndex(b));
    s.events.push({ e: 'arrive', hero: COLOURS.indexOf(colour) });
  }
  if (onGrid(s)) {
    const was = s.monster.tile!;
    stalk(fight, s);
    takeAim(fight, s, was);
  }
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
  m.aims = [];
  const distractor = s.heroes.find((h) => !h.down && colourIndex(h) === m.distractedBy);
  m.distractedBy = -1;
  aims.forEach((aim, k) => {
    const targets = k === 0 && distractor ? [distractor] : s.heroes.filter((h) => !h.down && aim.includes(h.tile!));
    for (const target of targets) {
      let dmg = roll(s, fight.monster.hit[0], fight.monster.hit[1]);
      if (k === 0 && distractor) dmg = halve(dmg);
      if (target.morphed) dmg = halve(dmg);
      if (target.guard) dmg = halve(dmg);
      if (m.shield > 0) {
        m.shield -= 1;
        dmg = halve(dmg);
        s.events.push({ e: 'shielded', dmg });
      }
      hurt(s, target, dmg, k);
    }
  });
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

/** The monster walks up to its steps toward the nearest hero and turns to face them. */
function stalk(fight: FightDef, s: BattleState): void {
  const target = nearestHero(s);
  if (!target) return;
  const heights = setOf(fight)!.heights;
  const blocked = new Set(s.heroes.filter((h) => !h.down).map((h) => h.tile!));
  for (const q of s.squads ?? []) if (squadUp(q)) blocked.add(q.tile);
  for (const sh of s.shards ?? []) if (sh.hp > 0) blocked.add(sh.tile);
  for (const t of s.trapped ?? []) if (t.fate === 'waiting') blocked.add(t.tile);
  let at = s.monster.tile!;
  for (let k = 0; k < GRID.monsterMove; k++) {
    const next = stepToward(heights, at, target.tile!, blocked);
    if (next < 0) break;
    at = next;
  }
  s.monster.tile = at;
  s.monster.facing = facingToward(at, target.tile!);
}

/** The monster marks the tiles its next attacks will hit, one aim per attack, each at a hero picked from the battle's generator. */
function takeAim(fight: FightDef, s: BattleState, was = s.monster.tile!): void {
  const from = s.monster.tile!;
  const standing = s.heroes.filter((h) => !h.down);
  const aims: number[][] = [];
  for (let k = 0; k < fight.monster.attacks && standing.length > 0; k++) {
    const t = standing[roll(s, 0, standing.length - 1)]!.tile!;
    const d = facingToward(from, t);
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
  s.events.push({ e: 'stalk', from: was, to: from, aims: aims.map((a) => [...a]) });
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
  hurt(s, target, dmg);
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

function hurt(s: BattleState, hero: HeroState, dmg: number, aim?: number): void {
  const c = colourIndex(hero);
  hero.hp -= dmg;
  s.events.push(aim === undefined ? { e: 'monster-hit', target: c, dmg } : { e: 'monster-hit', target: c, dmg, aim });
  if (hero.hp > 0) return;
  if (hero.morphed) {
    hero.morphed = false;
    hero.hp = TUNING.suitBreakHp;
    s.events.push({ e: 'suit-break', hero: c });
  } else {
    hero.hp = 0;
    hero.down = true;
    s.events.push({ e: 'down', hero: c });
  }
}

const halve = (n: number): number => Math.max(1, n >> 1);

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
    monster: { ...s.monster, ...(s.monster.aims ? { aims: s.monster.aims.map((a) => [...a]) } : {}) },
    ...(s.squads ? { squads: s.squads.map((q) => ({ ...q, bodies: q.bodies.map((b) => ({ ...b })) })) } : {}),
    ...(s.grey ? { grey: [...s.grey] } : {}),
    ...(s.wax ? { wax: [...s.wax] } : {}),
    ...(s.shards ? { shards: s.shards.map((sh) => ({ ...sh })) } : {}),
    ...(s.trapped ? { trapped: s.trapped.map((t) => ({ ...t })) } : {}),
    events: s.events.map((e) => ({ ...e })) as BattleEvent[],
  };
}
