import type { RngState } from '../sim/rng';
import {
  GRID,
  canRevive,
  healReach,
  actionsLeft,
  aimReach,
  blasterChance,
  BLASTER,
  weaponBonus,
  weaponOf,
  weaponPath,
  neighbours,
  stepFrom,
  WEAPON,
  OVERWATCH,
  shotsFor,
  SQUAD_THROW,
  strikeReach,
  walksFor,
  CAMERA,
  CREW_TARGET,
  monsterUp,
  SHARD_TARGET,
  GREYLING_WHO,
  crewBeside,
  PUSH,
  heightOver,
  GRID_RATINGS,
  MIX,
  PANELS,
  RATINGS,
  SQUAD,
  TUNING,
  angleOf,
  canStrike,
  canStrikeShard,
  canStrikeSquad,
  SHARDS,
  panelOf,
  colourIndex,
  distance,
  tileX,
  tileY,
  finaleReady,
  flankDamage,
  maskDamage,
  hitChance,
  isRerun,
  mixAims,
  mixFor,
  mixInReach,
  movesFor,
  onReel,
  panelFor,
  readyHeroes,
  roundsToGimmick,
  squadUp,
  suitOf,
  throwsFor,
  THROW,
  type BattleInput,
  type BattleState,
  type Facing,
  type FightDef,
  type HeroState,
  type MixId,
} from '../sim/battle';

/**
 * The bots on the board (R8.7). A bot looks at every ready hero, every tile
 * that hero could walk to (or staying put), and every action open from there,
 * and scores each plan as what the action is worth plus what the tile is worth
 * (out of the monster's shown aims, out of a squad's reach, behind the
 * monster). When the best plan walks, the bot sends the move; the next call
 * sees that hero must act, and picks the action from the new tile. It sees only
 * what a player sees: the state, the shown aims, the chances on screen.
 */
export interface Taste {
  /** What an action is worth for this hero standing at the hero's tile (the hero may be a copy standing elsewhere). */
  action(s: BattleState, fight: FightDef, me: HeroState, input: BattleInput): number;
  /** What standing on a tile at the end of the round is worth (usually a cost). */
  place(s: BattleState, fight: FightDef, me: HeroState, tile: number): number;
}

/** Every action a hero standing at `me.tile` could take, as legal inputs would list them there. */
function actionsAt(s: BattleState, fight: FightDef, me: HeroState, moved: boolean): BattleInput[] {
  const c = colourIndex(me);
  const out: BattleInput[] = [];
  if (canStrike(fight, s, me)) out.push({ hero: c, act: 'strike' });
  s.squads?.forEach((q, k) => canStrikeSquad(fight, me, q) && out.push({ hero: c, act: 'strike', target: k + 1 }));
  s.shards?.forEach((sh, k) => canStrikeShard(fight, me, sh) && out.push({ hero: c, act: 'strike', target: SHARD_TARGET + k }));
  if (!me.morphed && s.meter >= TUNING.morphCost) out.push({ hero: c, act: 'morph' });
  out.push({ hero: c, act: 'play' }, { hero: c, act: 'distract' });
  if (!me.guard) out.push({ hero: c, act: 'guard' });
  out.push({ hero: c, act: 'watch' }, ...shotsFor(fight, s, me));
  // R49: the camera crew: cover the one beside you, or patch them up.
  if (crewBeside(s, me.tile!) >= 0) out.push({ hero: c, act: 'cover' });
  const hurt = crewBeside(s, me.tile!, healReach(fight, me));
  if (hurt >= 0 && s.cameraHp![hurt]! < (s.cameraMax ?? CAMERA.hp)) out.push({ hero: c, act: 'heal', target: CREW_TARGET });
  for (const h of s.heroes) {
    if (h.down ? !canRevive(fight, s, me, h) : h.hp >= h.maxHp) continue;
    const at = h.colour === me.colour ? me.tile! : h.tile!;
    if (distance(me.tile!, at) <= healReach(fight, me)) out.push({ hero: c, act: 'heal', target: colourIndex(h) });
  }
  if (me.morphed) {
    for (const h of s.heroes) {
      if (h.colour === me.colour || !h.morphed || h.down || h.acted) continue;
      if (mixInReach(s, me, h)) out.push({ hero: c, act: 'mix', partner: colourIndex(h) });
    }
  }
  if (!moved && finaleReady(s) && colourIndex(readyHeroes(s)[0]!) === c) out.push({ hero: c, act: 'finale' });
  if (!moved) out.push(...throwsFor(fight, s, me));
  return out;
}

/**
 * The best plan for the board (R40.1: two actions a hero). A hero who has not
 * started weighs every plan for both actions: act twice where they stand, act
 * then walk, or walk then act; a mix or the finale takes the whole turn. A hero
 * halfway through weighs acting again where they stand against walking off.
 * The bot sends the first input of the best plan; the next call sees the rest.
 */
export function chooseOnGrid(s: BattleState, fight: FightDef, taste: Taste, rng: RngState): [BattleInput, RngState] {
  const moving = s.moving ?? -1;
  let top: BattleInput | undefined;
  let topValue = -Infinity;
  const consider = (input: BattleInput, value: number) => {
    if (value > topValue) {
      top = input;
      topValue = value;
    }
  };
  const heroes = moving >= 0 ? s.heroes.filter((h) => colourIndex(h) === moving) : readyHeroes(s);
  for (const hero of heroes) {
    const c = colourIndex(hero);
    const left = actionsLeft(hero);
    const { walk: walks, dash } = walksFor(fight, s, hero);
    // R18.3: every bot steps onto a trapped bystander it can reach: it is the point of a rescue.
    const rescue = (tile: number) => (tile !== hero.tile && s.trapped?.some((t) => t.fate === 'waiting' && t.tile === tile) ? GRID_RATINGS.rescue * 3 : 0);
    const placeAt = (tile: number) => taste.place(s, fight, tile === hero.tile ? hero : { ...hero, tile }, tile) + rescue(tile);
    const here = actionsAt(s, fight, hero, moving >= 0);
    const stay = placeAt(hero.tile!);
    // The best walk to end the turn on, after acting here.
    const bestWalk = walks.reduce((m, t) => Math.max(m, placeAt(t)), -Infinity);
    for (const input of here) {
      const v = taste.action(s, fight, hero, input);
      const whole = input.act === 'mix' || input.act === 'finale' || input.act === 'watch' || input.act === 'cover' || left <= 1;
      if (whole) {
        consider(input, v + stay);
        continue;
      }
      // A second action where they stand (not the same one-off twice), or a walk off.
      let then = stay;
      for (const second of here) {
        if (second.act === 'mix' || second.act === 'finale' || second.act === 'throw' || second.act === 'watch' || second.act === 'cover') continue;
        if (second.act === 'morph' || (second.act === input.act && (input.act === 'heal' || input.act === 'guard' || input.act === 'distract'))) continue;
        const me = input.act === 'morph' ? { ...hero, morphed: true } : hero;
        then = Math.max(then, taste.action(s, fight, me, second) * SECOND + stay);
      }
      consider(input, v + Math.max(then, bestWalk));
    }
    for (const tile of walks) {
      const me = { ...hero, tile };
      const place = placeAt(tile);
      if (left <= 1) {
        consider({ hero: c, act: 'move', to: tile }, place);
        continue;
      }
      let best = place;
      for (const input of actionsAt(s, fight, me, true)) best = Math.max(best, taste.action(s, fight, me, input) + place);
      consider({ hero: c, act: 'move', to: tile }, best);
    }
    // R40.3: a dash spends both actions on one long walk.
    for (const tile of dash) consider({ hero: c, act: 'move', to: tile }, placeAt(tile) - DASH_COST);
  }
  return [top!, rng];
}

/** A second action is weighed a little below the first: the first may change what the second is worth. */
const SECOND = 0.9;
/** R40.3: a dash gives up the turn's blow, so it has to buy a lot of safety or ground. */
const DASH_COST = 4;

const avg = (r: readonly [number, number]) => (r[0] + r[1]) / 2;
const strikeAvg = (morphed: boolean) => avg(morphed ? TUNING.strikeMorphed : TUNING.strikeUnmorphed);

/** The angle a hero standing at `me.tile` would hit the monster from. */
const angleFrom = (s: BattleState, me: HeroState) => angleOf(s.monster.tile!, s.monster.facing as Facing, me.tile!);

/** Expected damage of a strike on the monster from where the hero stands. */
export function strikeExpect(s: BattleState, fight: FightDef, me: HeroState): number {
  const angle = angleFrom(s, me);
  return (maskDamage(fight, flankDamage(panelStrike(s, me, strikeAvg(me.morphed)), angle), angle) * hitChance(fight, s, me, 'strike')) / 100;
}

/** R9.1: a strike's damage from the panel the hero stands on: a quarter more on their own colour, a quarter less on grey. */
export function panelStrike(s: BattleState, me: HeroState, dmg: number): number {
  const p = panelFor(s, me);
  return p === 'own' ? (dmg * PANELS.ownQuarters) / 4 : p === 'grey' ? (dmg * PANELS.greyQuarters) / 4 : dmg;
}

/** Expected damage of a damage mix from where the hero stands (burn counted in full); 0 for the others. */
export function mixExpect(s: BattleState, fight: FightDef, me: HeroState, id: MixId): number {
  const exposed = s.monster.exposed ? 2 : 1;
  const flank = (n: number) => maskDamage(fight, n, angleFrom(s, me));
  const chance = mixAims(id) ? hitChance(fight, s, me, 'mix') / 100 : 1;
  const ruby = MIX.rubyBase + MIX.rubyPerMix * (s.mixesUsed.length + (s.mixesUsed.includes('ruby') ? 0 : 1));
  switch (id) {
    case 'violet':
      return flank(avg(MIX.violetHit)) * exposed * chance;
    case 'sunburst':
      return (flank(avg(MIX.sunburstHit)) * exposed + MIX.sunburstBurn * MIX.sunburstRounds) * chance;
    case 'amber':
      return flank(avg(MIX.amberHit)) * exposed * chance;
    case 'ruby':
      return flank(ruby) * exposed * chance;
    default:
      return 0;
  }
}

/** How much the monster's shown aims and the squads next to a tile would hurt a hero standing there at the end of the round. */
export function danger(s: BattleState, fight: FightDef, me: HeroState, tile: number): number {
  let d = 0;
  (s.monster.aims ?? []).forEach((_, k) => {
    // R40.5: a shot stops at the first thing in its way, so standing behind someone (or a crate) is safe from it.
    if (!aimReach(fight, s, k, me).includes(tile)) return;
    // The bots leave cover to players: weighing it made the showboat stand in red behind crates and lose the clock.
    d += avg(fight.monster.hit);
  });
  for (const q of s.squads ?? []) {
    if (!squadUp(q)) continue;
    const bodies = q.bodies.filter((b) => b.fate === 'standing').length;
    if (distance(q.tile, tile) === 1) d += bodies * avg(SQUAD.hit);
    else if ((tileX(q.tile) === tileX(tile) || tileY(q.tile) === tileY(tile)) && distance(q.tile, tile) <= SQUAD_THROW.range) d += bodies * SQUAD_THROW.perBody * 0.5;
  }
  return me.morphed ? d / 2 : d;
}

/** R40.3, R62: expected damage of a shot along `dir` with the hero's own weapon (0 when it would not hit the monster); the sparkler's arc onto allies and camera crews counts against it. */
export function shootExpect(s: BattleState, fight: FightDef, me: HeroState, dir: number): number {
  const b = weaponPath(fight, s, me, dir as Facing);
  if (b.what !== 'monster') return 0;
  const angle = angleFrom(s, me);
  const hit = (maskDamage(fight, flankDamage(panelStrike(s, me, Math.max(1, avg(me.morphed ? BLASTER.morphed : BLASTER.unmorphed) + weaponBonus(me))), angle), angle) * blasterChance(fight, s, me, b.dist, b.passed.length)) / 100;
  // R62: with friendly fire on, a careful shooter counts what their own crew would take, at twice its weight.
  if (fight.friendlyFire === false) return hit;
  const ours = (t: number) => s.heroes.some((h) => !h.down && h.tile === t && h !== me) || (s.cameras ?? []).some((c, i) => c === t && (s.cameraHp?.[i] ?? 0) > 0);
  const singed = b.passed.length * WEAPON.friendly;
  const w = weaponOf(me);
  if (w === 'sparkler') return hit - singed * 2 - neighbours(b.at).filter(ours).length * WEAPON.arc * 2;
  if (w === 'torch') {
    const behind = stepFrom(b.at, dir as Facing);
    return hit - singed * 2 - (behind >= 0 && ours(behind) ? avg(me.morphed ? BLASTER.morphed : BLASTER.unmorphed) : 0);
  }
  return hit - singed * 2;
}

/** R62: the ratings a shot's weapon effect is likely to add: a shove or a reel-in, an arc onto each Greyling beside, a brace on each ally the lens passes. */
export function weaponRatings(s: BattleState, fight: FightDef, me: HeroState, dir: number): number {
  const w = weaponOf(me);
  const b = weaponPath(fight, s, me, dir as Facing);
  if (w === 'torch' || w === 'reel') return b.what === 'monster' ? PUSH.ratings * 0.7 : 0;
  if (w === 'lens') return b.passed.length * WEAPON.glowRatings;
  if (w === 'mortar') return b.what !== 'monster' && b.what !== 'none' && monsterUp(s) && neighbours(b.at).includes(s.monster.tile!) ? PUSH.ratings * 0.7 : 0;
  if (w === 'sparkler') return neighbours(b.at).filter((t) => (s.squads ?? []).some((q) => q.tile === t && q.bodies.some((x) => x.fate === 'standing'))).length * WEAPON.arcRatings;
  return 0;
}

/**
 * R40.4: what overwatch is likely worth: when the monster will walk toward this
 * hero (it stalks the nearest one) and is not already in reach, about one strike
 * at the overwatch penalty; else little.
 */
export function watchExpect(s: BattleState, fight: FightDef, me: HeroState): number {
  if (canStrike(fight, s, me)) return 0;
  // The monster walks toward the nearest standing hero: only that hero is sure to see it come.
  const d = distance(me.tile!, s.monster.tile!);
  const others = s.heroes.filter((h) => !h.down && h.colour !== me.colour).map((h) => distance(h.tile!, s.monster.tile!));
  if (others.some((o) => o < d)) return 0;
  if (d - strikeReach(fight, me.tile!, s.monster.tile!) > GRID.monsterMove) return 0;
  const [lo, hi] = me.morphed ? TUNING.strikeMorphed : TUNING.strikeUnmorphed;
  return ((lo + hi) / 2) * ((hitChance(fight, s, me, 'strike') - OVERWATCH.penalty) / 100);
}

/** R49: the blows a camera operator can expect this round: the shown aims on their tile, and the Greylings beside them. */
export function crewThreat(s: BattleState, fight: FightDef, n: number): number {
  const cam = s.cameras![n]!;
  const hit = (fight.monster.hit[0] + fight.monster.hit[1]) / 2;
  const aimed = (s.monster.aims ?? []).filter((a) => a.includes(cam)).length * hit;
  const mob = (s.squads ?? []).filter((q) => squadUp(q) && distance(q.tile, cam) === 1).reduce((t, q) => t + q.bodies.filter((b) => b.fate === 'standing').length * 1.5, 0);
  return aimed + mob;
}

/** R49: what a camera going dark costs: the lost ratings, and the whole fight when it is the last one. */
function crewWorth(s: BattleState): number {
  const live = (s.cameraHp ?? []).filter((h) => h > 0).length;
  return live <= 1 ? 500 : CAMERA.lostRatings * 2;
}

/** R49.2: what covering the operator beside a hero saves, less what the hero pays for it. */
export function coverValue(s: BattleState, fight: FightDef, me: HeroState): number {
  const n = crewBeside(s, me.tile!);
  if (n < 0) return -1;
  const threat = crewThreat(s, fight, n);
  if (threat <= 0) return -1;
  const hp = s.cameraHp![n]!;
  const saves = threat >= hp ? crewWorth(s) : CAMERA.ratings + CAMERA.meter / 2;
  return me.hp > threat + 4 ? saves - threat : -1;
}

/** R49.1: what patching up an operator in reach is worth: a lot when the blows coming would put them down. */
export function crewHealValue(s: BattleState, fight: FightDef, me: HeroState): number {
  const n = crewBeside(s, me.tile!, healReach(fight, me));
  if (n < 0) return -1;
  const hp = s.cameraHp![n]!;
  const threat = Math.max(crewThreat(s, fight, n), fight.monster.hit[1]);
  return hp <= threat ? crewWorth(s) / 4 : -1;
}

/** The suit a hero's mix partner would make with them. */
const mixOfPair = (s: BattleState, me: HeroState, partner: number): MixId =>
  mixFor(suitOf(me), suitOf(s.heroes.find((h) => colourIndex(h) === partner)!)).id;

const recapDue = (s: BattleState, fight: FightDef): boolean => fight.monster.gimmick === 'recap' && roundsToGimmick(fight, s.round) === 1;

/** The heroes' HP as a share, for heals. */
const heroAt = (s: BattleState, c: number) => s.heroes.find((h) => colourIndex(h) === c)!;

/** Nearest standing squad's front body HP left, for finishing a squad off. */
const squadValue = (s: BattleState, me: HeroState, k: number): number => {
  const q = s.squads![k]!;
  if (!squadUp(q)) return 0;
  const body = q.bodies.find((b) => b.fate === 'standing')!;
  return body.hp <= strikeAvg(me.morphed) ? 1 : 0.6;
};

/**
 * R9.2: what breaking into a shard is worth now: the share of the shard a strike
 * takes, times the chain (its damage to the monster and to Greylings standing on
 * the colour, and the ratings for `style`). Heroes whose suit colour it drains get
 * their bonus back, which counts a little.
 */
export function shardValue(s: BattleState, me: HeroState, k: number, style: boolean): number {
  const sh = s.shards![k]!;
  const colour = panelOf(sh.tile);
  const share = Math.min(1, strikeAvg(me.morphed) / sh.hp);
  const onIt = (s.squads ?? []).filter((q) => squadUp(q) && panelOf(q.tile) === colour).reduce((n, q) => n + q.bodies.filter((b) => b.fate === 'standing').length, 0);
  const monster = panelOf(s.monster.tile!) === colour ? SHARDS.chainMonster : 0;
  const owners = s.heroes.filter((h) => !h.down && suitOf(h) === colour).length;
  const chain = monster + onIt * SHARDS.chainBody + owners * 2 + (style ? SHARDS.chainRatings : 0);
  return share * chain;
}

/**
 * R9.3: what a throw is worth to the showboat. An ally who has yet to act is
 * worth throwing where their strike would do more (behind the monster, onto
 * their colour), less the danger where they land; a squad, for its fall and
 * for landing far from the team. Both pay the throw's ratings.
 */
export function throwValue(s: BattleState, fight: FightDef, who: number, to: number, w: number): number {
  if (who < GREYLING_WHO) {
    const ally = heroAt(s, who);
    if (ally.acted || ally.down) return -1;
    const there = { ...ally, tile: to };
    const gain = (canStrike(fight, s, there) ? strikeExpect(s, fight, there) : 0) - (canStrike(fight, s, ally) ? strikeExpect(s, fight, ally) : 0);
    if (gain <= 0) return -1;
    return THROW.allyRatings + w * gain - 0.8 * danger(s, fight, there, to);
  }
  const q = s.squads![who - GREYLING_WHO]!;
  const standing = q.bodies.filter((b) => b.fate === 'standing').length;
  const away = Math.min(...s.heroes.filter((h) => !h.down).map((h) => distance(h.tile!, to)));
  return THROW.squadRatings + w * THROW.squadDmg * standing * 0.5 + 0.5 * Math.min(away, 3);
}

/**
 * The safe, efficient player on the board: stays out of the shown aims, heals
 * at 10 HP, morphs, clears squads next to it, then takes the most expected
 * damage per turn. Never finishes a downed Greyling (there is nothing in it).
 */
export const greedyTaste: Taste = {
  action(s, fight, me, i) {
    switch (i.act) {
      case 'finale':
        return 1000;
      case 'heal': {
        // R49: the safe player (the jam comment's "stand outside of red and attack") looks after the five, not the crews.
        if (i.target === CREW_TARGET) return -1;
        const t = heroAt(s, i.target);
        return t.hp <= 10 ? 100 - t.hp : -1;
      }
      case 'cover':
        return -1;
      case 'morph':
        return recapDue(s, fight) ? -1 : 60;
      case 'mix': {
        const id = mixOfPair(s, me, i.partner);
        const perTurn = mixExpect(s, fight, me, id) / 2;
        return perTurn > strikeExpect(s, fight, me) ? 20 + perTurn : -1;
      }
      case 'strike':
        if (i.target && i.target >= SHARD_TARGET) return 4 + shardValue(s, me, i.target - SHARD_TARGET, false);
        if (i.target) return squadUp(s.squads![i.target - 1]!) ? 22 + 10 * squadValue(s, me, i.target - 1) : -5;
        return (me.morphed ? 20 : 0) + strikeExpect(s, fight, me);
      case 'play':
        return me.morphed ? 0 : 5;
      case 'guard':
        return danger(s, fight, me, me.tile!) > 0 ? 3 : -1;
      case 'shoot':
        return shootExpect(s, fight, me, i.dir) > 0 ? (me.morphed ? 12 : 0) + shootExpect(s, fight, me, i.dir) : -1;
      case 'watch':
        return watchExpect(s, fight, me) > 0 ? (me.morphed ? 20 : 0) + watchExpect(s, fight, me) : -1;
      case 'distract':
        return 0;
      case 'move':
      case 'throw':
        return -1;
    }
  },
  place(s, fight, me, tile) {
    // R40: the safe player is the one the jam comment described: never stands in red.
    return -6 * danger(s, fight, me, tile) + approach(s, me, tile);
  },
};

/**
 * R49.3: where a hero is heading: the monster while it stands; in a Greyling
 * fight with the ringleader down, the nearest Greyling still standing.
 */
function goalOf(s: BattleState, me: HeroState): number {
  if (monsterUp(s) && s.monster.id !== 'extras') return s.monster.tile!;
  const targets = [...(monsterUp(s) ? [s.monster.tile!] : []), ...(s.squads ?? []).filter(squadUp).map((q) => q.tile)];
  if (targets.length === 0) return s.monster.tile!;
  return targets.reduce((a, t) => (distance(t, me.tile!) < distance(a, me.tile!) ? t : a));
}

/** R49.3: a step toward the goal, worth a little; in a Greyling fight (every one has to go down), worth more. */
function approach(s: BattleState, me: HeroState, tile: number): number {
  const here = s.heroes.find((h) => h.colour === me.colour)!;
  const goal = goalOf(s, here);
  const gain = distance(here.tile!, goal) - distance(tile, goal);
  return gain * (s.monster.id === 'extras' ? 3 : 0.5);
}

/**
 * How much the showboat weighs damage now: 2.2 when the monster's HP left needs
 * a good share of a suited strike per hero per round to fall before the cap,
 * else 0.5. A wave is a short lesson with a tight cap: no time to show off.
 * R40: with two actions a hero, damage is needed sooner; a pair (the Pilot) has
 * slack to show off. R8.11: in a short duel (seven rounds or fewer since R40) it keeps a round spare.
 */
function urgency(s: BattleState, fight: FightDef): number {
  const standing = s.heroes.filter((h) => !h.down);
  const roundsLeft = Math.max(1, fight.maxRounds - s.round + 1);
  const spare = fight.maxRounds <= 7 ? 1 : 0;
  const needPerTurn = s.monster.hp / Math.max(1, roundsLeft - spare) / Math.max(1, standing.length);
  const urgent = fight.heroes.length <= 2 ? 0.5 : 0.35;
  return needPerTurn > strikeAvg(true) * urgent || fight.monster.id === 'extras' ? 2.2 : 0.5;
}

/**
 * The showboat on the board: as off the board (fresh mixes, poses, saving a mix
 * or the finale for the final blow), plus flanks, height and team-ups, and it
 * steps out of shown aims for the dodge. Keeps the team within reach of the
 * monster so the mixes stay open.
 */
export const styleTaste: Taste = {
  action(s, fight, me, i) {
    const standing = s.heroes.filter((h) => !h.down);
    const roundsLeft = Math.max(1, fight.maxRounds - s.round + 1);
    const w = urgency(s, fight);
    switch (i.act) {
      case 'finale':
        return 1000;
      case 'mix': {
        const id = mixOfPair(s, me, i.partner);
        const dmg = mixExpect(s, fight, me, id);
        const sure = mixAims(id) ? MIX.violetHit[0] : 0;
        if (dmg > 0 && sure >= s.monster.hp && id !== 'sunburst') return isRerun(s, id) && roundsLeft > 2 ? 0 : 900;
        let show = isRerun(s, id) ? RATINGS.mix >> 1 : RATINGS.mix;
        if (!s.mixesUsed.includes(id) && !onReel(s, id)) show += RATINGS.newMix;
        const hurt = standing.filter((h) => h.hp * 2 < h.maxHp).length;
        if (id === 'coral') show += MIX.coralRatings;
        if (id === 'teal') show += hurt * 4 - 4;
        if (id === 'mint') show += s.heroes.some((h) => h.down) ? 12 : hurt * 2 - 6;
        if (id === 'lime') show += standing.filter((h) => !h.morphed).length * 3 - 3;
        const angle = mixAims(id) ? angleFrom(s, me) : 'front';
        if (angle === 'back') show += GRID_RATINGS.back;
        if (angle === 'side') show += GRID_RATINGS.side;
        return (show + w * dmg) / 2;
      }
      case 'heal': {
        if (i.target === CREW_TARGET) return crewHealValue(s, fight, me);
        const t = heroAt(s, i.target);
        return t.hp <= 6 ? 100 - t.hp : -1;
      }
      case 'cover':
        return coverValue(s, fight, me);
      case 'morph': {
        const opens = s.heroes.filter((h) => h.morphed && !h.down && !s.mixesUsed.includes(mixFor(suitOf(me), suitOf(h)).id)).length;
        return recapDue(s, fight) ? -1 : 60 + 5 * opens;
      }
      case 'play':
        // R40: behind the clock a pose is worth half: the second action is better spent closing in.
        return me.morphed ? (s.monster.hp <= strikeAvg(true) * 2 ? -1 : RATINGS.pose / (w > 1 ? 2 : 1)) : RATINGS.play + 3;
      case 'strike': {
        if (i.target && i.target >= SHARD_TARGET) return RATINGS.strike + shardValue(s, me, i.target - SHARD_TARGET, true);
        if (i.target) return squadUp(s.squads![i.target - 1]!) ? 12 + 8 * squadValue(s, me, i.target - 1) : -5;
        const angle = angleFrom(s, me);
        const flair = angle === 'back' ? GRID_RATINGS.back : angle === 'side' ? GRID_RATINGS.side : 0;
        const allies = standing.filter((h) => h.colour !== me.colour && distance(h.tile!, me.tile!) === 1).length;
        const team = (allies * GRID.teamChance * (GRID_RATINGS.team + w * strikeAvg(me.morphed) * 0.5)) / 100;
        const lit = panelFor(s, me) === 'own' ? PANELS.ownRatings : 0;
        const shove = angle === 'back' || heightOver(fight, s, me) > 0 ? PUSH.ratings + PUSH.slam * 0.3 : 0;
        return RATINGS.strike + flair + lit + w * strikeExpect(s, fight, me) + team + shove;
      }
      case 'guard':
        return danger(s, fight, me, me.tile!) > 4 ? 2 : -1;
      case 'shoot': {
        const e = shootExpect(s, fight, me, i.dir);
        if (e <= 0) return -1;
        const angle = angleFrom(s, me);
        const flair = angle === 'back' ? GRID_RATINGS.back : angle === 'side' ? GRID_RATINGS.side : 0;
        return BLASTER.ratings + flair + w * e + weaponRatings(s, fight, me, i.dir);
      }
      case 'watch': {
        const e = watchExpect(s, fight, me);
        return e > 0 ? OVERWATCH.ratings + w * e : -1;
      }
      case 'distract':
        return RATINGS.distract;
      case 'throw':
        return throwValue(s, fight, i.who, i.to, w);
      case 'move':
        return -1;
    }
  },
  place(s, fight, me, tile) {
    const here = s.heroes.find((h) => h.colour === me.colour)!;
    const dodge = here.tile !== tile && (s.monster.aims?.some((a) => a.includes(here.tile!)) ?? false) && danger(s, fight, me, tile) === 0 ? GRID_RATINGS.dodge : 0;
    const near = me.morphed && distance(tile, s.monster.tile!) <= 2 ? 1 : 0;
    const aimed = s.monster.aims?.some((a) => a.includes(tile)) ?? false;
    const hold = aimed && me.hp > 14 ? RATINGS.pose / 2 : 0;
    // R40: a walk costs an action, so behind the clock a step toward the monster is worth taking.
    const w = urgency(s, fight);
    const closer = me.morphed && w > 1 ? Math.min(3, distance(here.tile!, s.monster.tile!) - distance(tile, s.monster.tile!)) * 2 : 0;
    return dodge + near + hold + closer + approach(s, me, tile) - danger(s, fight, me, tile) * (me.hp <= 12 ? 1.5 : 0.8);
  },
};
