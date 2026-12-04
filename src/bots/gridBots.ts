import type { RngState } from '../sim/rng';
import {
  GRID,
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
  s.shards?.forEach((sh, k) => canStrikeShard(fight, me, sh) && out.push({ hero: c, act: 'strike', target: k + 3 }));
  if (!me.morphed && s.meter >= TUNING.morphCost) out.push({ hero: c, act: 'morph' });
  out.push({ hero: c, act: 'play' }, { hero: c, act: 'distract' }, { hero: c, act: 'guard' });
  for (const h of s.heroes) {
    if (h.down || h.hp >= h.maxHp) continue;
    const at = h.colour === me.colour ? me.tile! : h.tile!;
    if (distance(me.tile!, at) <= GRID.healReach) out.push({ hero: c, act: 'heal', target: colourIndex(h) });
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

/** The best plan for the board: a move, or the action of a hero who is where they want to be. */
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
    const tiles = moving >= 0 ? [hero.tile!] : [hero.tile!, ...movesFor(fight, s, hero)];
    for (const tile of tiles) {
      const me = tile === hero.tile ? hero : { ...hero, tile };
      // R18.3: every bot steps onto a trapped bystander it can reach: it is the point of a rescue.
      const rescue = tile !== hero.tile && s.trapped?.some((t) => t.fate === 'waiting' && t.tile === tile) ? GRID_RATINGS.rescue * 3 : 0;
      const place = taste.place(s, fight, me, tile) + rescue;
      for (const input of actionsAt(s, fight, me, moving >= 0 || tile !== hero.tile)) {
        const v = taste.action(s, fight, me, input) + place;
        consider(tile === hero.tile ? input : { hero: colourIndex(hero), act: 'move', to: tile }, v);
      }
    }
  }
  return [top!, rng];
}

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
  const aimed = s.monster.aims?.filter((a) => a.includes(tile)).length ?? 0;
  let d = aimed * avg(fight.monster.hit);
  for (const q of s.squads ?? []) {
    if (!squadUp(q) || distance(q.tile, tile) !== 1) continue;
    d += q.bodies.filter((b) => b.fate === 'standing').length * avg(SQUAD.hit);
  }
  return me.morphed ? d / 2 : d;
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
  if (who < 5) {
    const ally = heroAt(s, who);
    if (ally.acted || ally.down) return -1;
    const there = { ...ally, tile: to };
    const gain = (canStrike(fight, s, there) ? strikeExpect(s, fight, there) : 0) - (canStrike(fight, s, ally) ? strikeExpect(s, fight, ally) : 0);
    if (gain <= 0) return -1;
    return THROW.allyRatings + w * gain - 0.8 * danger(s, fight, there, to);
  }
  const q = s.squads![who - 5]!;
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
        const t = heroAt(s, i.target);
        return t.hp <= 10 ? 100 - t.hp : -1;
      }
      case 'morph':
        return recapDue(s, fight) ? -1 : 60;
      case 'mix': {
        const id = mixOfPair(s, me, i.partner);
        const perTurn = mixExpect(s, fight, me, id) / 2;
        return perTurn > strikeExpect(s, fight, me) ? 20 + perTurn : -1;
      }
      case 'strike':
        if (i.target && i.target >= 3) return 4 + shardValue(s, me, i.target - 3, false);
        if (i.target) return squadUp(s.squads![i.target - 1]!) ? 22 + 10 * squadValue(s, me, i.target - 1) : -5;
        return (me.morphed ? 20 : 0) + strikeExpect(s, fight, me);
      case 'play':
        return me.morphed ? 0 : 5;
      case 'guard':
        return danger(s, fight, me, me.tile!) > 0 ? 3 : -1;
      case 'distract':
        return 0;
      case 'move':
      case 'throw':
        return -1;
    }
  },
  place(s, fight, me, tile) {
    return -1.5 * danger(s, fight, me, tile);
  },
};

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
    // R8.11: in a short duel (six rounds or fewer) a stylish player keeps a round spare.
    const spare = fight.maxRounds <= 6 ? 1 : 0;
    const needPerTurn = s.monster.hp / Math.max(1, roundsLeft - spare) / Math.max(1, standing.length);
    // A wave is a short lesson with a tight cap: no time to show off.
    const w = needPerTurn > strikeAvg(true) * 0.5 || fight.monster.id === 'extras' ? 2.2 : 0.5;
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
        const t = heroAt(s, i.target);
        return t.hp <= 6 ? 100 - t.hp : -1;
      }
      case 'morph': {
        const opens = s.heroes.filter((h) => h.morphed && !h.down && !s.mixesUsed.includes(mixFor(suitOf(me), suitOf(h)).id)).length;
        return recapDue(s, fight) ? -1 : 60 + 5 * opens;
      }
      case 'play':
        return me.morphed ? (s.monster.hp <= strikeAvg(true) * 2 ? -1 : RATINGS.pose) : RATINGS.play + 3;
      case 'strike': {
        if (i.target && i.target >= 3) return RATINGS.strike + shardValue(s, me, i.target - 3, true);
        if (i.target) return squadUp(s.squads![i.target - 1]!) ? 12 + 8 * squadValue(s, me, i.target - 1) : -5;
        const angle = angleFrom(s, me);
        const flair = angle === 'back' ? GRID_RATINGS.back : angle === 'side' ? GRID_RATINGS.side : 0;
        const allies = standing.filter((h) => h.colour !== me.colour && distance(h.tile!, me.tile!) === 1).length;
        const team = (allies * GRID.teamChance * (GRID_RATINGS.team + w * strikeAvg(me.morphed) * 0.5)) / 100;
        const lit = panelFor(s, me) === 'own' ? PANELS.ownRatings : 0;
        return RATINGS.strike + flair + lit + w * strikeExpect(s, fight, me) + team;
      }
      case 'guard':
        return danger(s, fight, me, me.tile!) > 4 ? 2 : -1;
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
    return dodge + near + hold - danger(s, fight, me, tile) * (me.hp <= 12 ? 1.5 : 0.8);
  },
};
