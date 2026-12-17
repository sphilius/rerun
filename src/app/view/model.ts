import {
  COLOURS,
  LAUGH,
  RECAP,
  roundsToGimmick,
  MIX,
  TUNING,
  actionsFor,
  actionsLeft,
  finaleReady,
  isRerun,
  MIXES,
  mixOf,
  suitOf,
  readyHeroes,
  onGrid,
  hitChance,
  angleTo,
  legalInputs,
  GRID,
  tileX,
  tileY,
  panelFor,
  panelOf,
  throwsFor,
  SHARDS,
  THROW,
  BLASTER,
  OVERWATCH,
  blasterChance,
  gridFight,
  type Facing,
  type BattleEvent,
  type BattleInput,
  type BattleState,
  type FightDef,
  knownFight,
  strikeBonus,
  shotBonus,
  weaponBonus,
  weaponOf,
  weaponPath,
  WEAPONS,
  jobOf,
  JOB_TUNING,
  healReach,
  JOB_DEFS,
  skillsOf,
  walksFor,
  walkPath,
  type Colour,
  CREW_TARGET,
  crewBeside,
  SHARD_TARGET,
  GREYLING_WHO,
} from '../../sim/battle';
import { crewName } from './crew';
import { maskOf } from './masks';
import { CARD_KEYS } from './giantHand';
import { LIMBS, finisherOpen, limbsOf, superAt, giantDefFor, giantInputs, isFit, type GiantAction, type GiantDef, type GiantEvent, type GiantState } from '../../sim/giant';
import type { EpisodeInput } from '../../sim/episode';
import { CAST, SHOW } from '../../story';
import { HERO_HEX } from '../battleText';

/** R62: what each weapon does past the hit, for the attack menu. */
const WEAPON_DOES = { torch: 'burns the next thing behind for half and shoves', reel: 'reels the monster a tile toward you', sparkler: 'arcs 2 to everything beside it, allies too', mortar: 'lobs over allies; shoves the monster off a tile beside it', lens: 'passes through allies and braces them' } as const;

/**
 * What the battle screen shows, worked out from the state alone. Pure, so it
 * is tested without a browser; the stage and the HUD only draw it.
 */
export const HERO_KEYS = ['r', 'b', 'y', 'g', 'p'] as const;

export interface HeroCard {
  colour: number;
  name: string;
  colourName: string;
  hex: string;
  /** Not in this fight yet (runs in later) or not in it at all. */
  present: boolean;
  hp: number;
  maxHp: number;
  morphed: boolean;
  down: boolean;
  acted: boolean;
  /** R40.1: actions left this round on the board (0 to 2); off the board 1 until they act. */
  actions: number;
  ready: boolean;
  key: string;
  /** The colour of the suit worn now: their own unless Inklash retuned it. */
  suit: number;
  suitName: string;
  suitHex: string;
  /** R42: the hero's job and skills in this fight, for the badge's hover line ("Brawler: Haymaker, Tumble"); empty with none. */
  job: string;
}

export interface ActionOption {
  key: string;
  label: string;
  detail: string;
  /** Set when the action needs no target. */
  input?: EpisodeInput;
  /** Set when the player then picks a hero (by card or colour key): who to patch up, or who to mix with. */
  targets?: TargetOption[];
}

export interface TargetOption {
  /** The hero picked (by card or colour key), or -1 for a target on its own number key. */
  colour: number;
  /** R8.9: the number key of a target that is not a hero (the monster, a Greyling squad). */
  key?: string;
  label: string;
  detail: string;
  input: EpisodeInput;
}

export const heroName = (c: number): string => CAST[c]?.short ?? `Hero ${c}`;

/** The heroes who may act now: on the board, only the one who just moved until they act. */
function actingNow(state: BattleState): Set<string> {
  const moving = state.moving ?? -1;
  return new Set(readyHeroes(state).filter((h) => moving < 0 || COLOURS.indexOf(h.colour) === moving).map((h) => h.colour));
}

export function heroCards(fight: FightDef, state: BattleState): HeroCard[] {
  const ready = actingNow(state);
  return fight.heroes.map((colour) => {
    const c = COLOURS.indexOf(colour);
    const h = state.heroes.find((x) => x.colour === colour);
    return {
      colour: c,
      name: heroName(c),
      colourName: CAST[c]!.colour,
      hex: HERO_HEX[c]!,
      present: !!h,
      hp: h?.hp ?? 0,
      maxHp: h?.maxHp ?? TUNING.heroHp,
      morphed: h?.morphed ?? false,
      down: h?.down ?? false,
      acted: h?.acted ?? false,
      actions: h ? (onGrid(state) ? actionsLeft(h) : h.acted || h.down ? 0 : 1) : 0,
      job: jobLine(fight, colour),
      ready: ready.has(colour),
      key: HERO_KEYS[c]!,
      suit: h ? suitOf(h) : c,
      suitName: CAST[h ? suitOf(h) : c]!.colour,
      suitHex: HERO_HEX[h ? suitOf(h) : c]!,
    };
  });
}

/** The hero the screen selects by default: the first one still to act. */
export function defaultHero(state: BattleState): number {
  if ((state.moving ?? -1) >= 0 && state.outcome === 'ongoing') return state.moving!;
  const h = readyHeroes(state)[0];
  return h ? COLOURS.indexOf(h.colour) : -1;
}

/**
 * The actions of one ready hero: strike, morph, play and distract on their
 * own keys, "Patch up" and "Mix" open a pick of the hero to target, and the
 * finale on F when it is open. On the board (R8.9) guard joins them, a strike
 * with more than one target in reach opens a pick of the target, and every
 * attack shows its chance to hit. Moving is not here: the tiles are picked on
 * the board (`heroMoves`). At most six entries, whatever the team size.
 */
export function heroActions(state: BattleState, hero: number, fight?: FightDef): ActionOption[] {
  const h = state.heroes.find((x) => COLOURS.indexOf(x.colour) === hero);
  if (!h) return [];
  const legal = actionsFor(state, h, fight);
  const grid = onGrid(state) && !!fight;
  const out: ActionOption[] = [];
  const add = (label: string, detail: string, rest: Pick<ActionOption, 'input' | 'targets'>) =>
    out.push({ key: String(out.length + 1), label, detail, ...rest });
  // R42: the crew's job and skills add to what the menu promises.
  const ff = fight ?? knownFight(state);
  const sb = strikeBonus(ff, state, h);
  const [lo, hi] = (h.morphed ? TUNING.strikeMorphed : TUNING.strikeUnmorphed).map((n) => n + sb);
  const strikes = legal.filter((i) => i.act === 'strike');
  const panel = grid ? panelFor(state, h) : 'plain';
  const lit = panel === 'own' ? ', from your own panel: a quarter more' : panel === 'grey' ? ', from a grey tile: a quarter less' : '';
  const strikeDetail = (input: BattleInput): string => {
    const t = input.act === 'strike' ? (input.target ?? 0) : 0;
    if (t >= 3) {
      const sh = state.shards?.[t - 3];
      const colour = sh ? CAST[panelOf(sh.tile)]!.colour : 'its';
      return `Always lands, ${lo} to ${hi} of its ${sh?.hp ?? SHARDS.hp} HP. Breaking it brings ${colour} back in a chain`;
    }
    if (!grid) return `${lo} to ${hi} damage`;
    if (t) return `${lo} to ${hi} damage${lit}`;
    const angle = angleTo(state, h);
    const from = angle === 'back' ? ', from behind: half again' : angle === 'side' ? ', from the side' : '';
    return `${hitChance(fight!, state, h, 'strike')} % to hit, ${lo} to ${hi} damage${from}${lit}`;
  };
  const targetName = (t: number): string =>
    t === 0 ? `Strike ${state.monster.id === 'extras' ? 'the ringleader' : 'the monster'}` : t >= SHARD_TARGET ? `Strike violet shard ${t - SHARD_TARGET + 1}` : `Strike ${greylingName(state, t - 1)}`;
  const strikeTarget = (input: BattleInput, k: number): TargetOption => {
    const t = input.act === 'strike' ? (input.target ?? 0) : 0;
    return { colour: -1, ...(k < 9 ? { key: String(k + 1) } : {}), label: targetName(t), detail: strikeDetail(input), input };
  };
  const weak = h.morphed ? 'Strike' : 'Strike (weak)';
  // R40.3: blaster shots sit with the strikes: one "Attack" entry, so the menu keeps to six.
  const [blo, bhi] = (h.morphed ? BLASTER.morphed : BLASTER.unmorphed).map((n) => Math.max(1, n + shotBonus(ff, h) + weaponBonus(h)));
  const shots = legal.filter((i) => i.act === 'shoot');
  const shotTarget = (input: BattleInput, k: number): TargetOption => {
    const dir = (input.act === 'shoot' ? input.dir : 0) as Facing;
    const f = fight ?? gridFight(state);
    const b = weaponPath(f, state, h, dir);
    const what = b.what === 'monster' ? (state.monster.id === 'extras' ? 'the ringleader' : 'the monster') : b.what === 'squad' ? greylingName(state, b.k) : `violet shard ${b.k + 1}`;
    const detail =
      b.what === 'monster'
        ? `${blasterChance(f, state, h, b.dist, b.passed.length)} % to hit, ${blo} to ${bhi} damage, ${WEAPON_DOES[weaponOf(h)]}; ${b.dist} tiles off`
        : `Always lands, ${blo} to ${bhi} damage, ${WEAPON_DOES[weaponOf(h)]}; ${b.dist} tiles off`;
    const n = strikes.length + k;
    return { colour: -1, ...(n < 9 ? { key: String(n + 1) } : {}), label: `${WEAPONS[weaponOf(h)].name} at ${what}`, detail, input };
  };
  const attacks = strikes.length + shots.length;
  if (attacks === 1 && strikes.length === 1) {
    const only = strikes[0]!;
    const t = only.act === 'strike' ? (only.target ?? 0) : 0;
    add(t >= SHARD_TARGET ? `${weak}: violet shard ${t - SHARD_TARGET + 1}` : t ? `${weak}: ${greylingName(state, t - 1)}` : weak, strikeDetail(only), { input: only });
  } else if (attacks === 1) {
    const one = shotTarget(shots[0]!, 0);
    add(one.label, one.detail, { input: shots[0]! });
  } else if (attacks > 1) {
    add(strikes.length ? `${weak}...` : `${WEAPONS[weaponOf(h)].name}...`, 'More than one target: pick which', { targets: [...strikes.map(strikeTarget), ...shots.map(shotTarget)] });
  }
  // R40.4: the stances (brace, overwatch, draw its eye; R49.2 cover the crew) share one entry.
  const stances: TargetOption[] = [];
  for (const input of legal) {
    if (input.act === 'morph') {
      add(`"${SHOW.word}"`, `Suit up for ${TUNING.morphCost} meter: hit harder, take half`, { input });
    } else if (input.act === 'play') {
      add(h.morphed ? 'Pose' : 'Play to the cameras', `+${h.morphed ? TUNING.playMeterMorphed : TUNING.playMeterUnmorphed} meter, ratings`, { input });
    } else if (input.act === 'distract') {
      stances.push({ colour: -1, key: String(stances.length + 1), label: 'Distract', detail: 'Draw the next attack, for half damage', input });
    } else if (input.act === 'guard') {
      stances.push({ colour: -1, key: String(stances.length + 1), label: 'Guard', detail: 'Brace yourself: take half from every hit until your next turn', input });
    } else if (input.act === 'cover') {
      stances.push({ colour: -1, key: String(stances.length + 1), label: 'Cover the crew', detail: `Ends your turn: every blow meant for ${crewName(crewBeside(state, h.tile!))} hits you instead, at full force`, input });
    } else if (input.act === 'watch') {
      stances.push({ colour: -1, key: String(stances.length + 1), label: 'Overwatch', detail: `Ends your turn: the first step it takes into your reach draws a shot (${OVERWATCH.penalty} % less to hit)`, input });
    }
  }
  if (stances.length === 1) add(stances[0]!.label, stances[0]!.detail, { input: stances[0]!.input as BattleInput });
  else if (stances.length > 1) add('Hold...', 'Guard, Cover the crew, Overwatch or Distract: pick one', { targets: stances });
  const healAmount = TUNING.heal + (jobOf(ff, h) === 'medic' ? JOB_TUNING.medicHeal : 0);
  const heals = legal.flatMap((input): TargetOption[] =>
    input.act === 'heal'
      ? input.target === CREW_TARGET
        ? [{ colour: -1, label: `Patch up ${crewName(crewBeside(state, h.tile!, healReach(ff, h)))}`, detail: `Camera operator: +${healAmount} HP`, input }]
        : [
          state.heroes.find((x) => COLOURS.indexOf(x.colour) === input.target)?.down
            ? { colour: input.target, label: `Get ${heroName(input.target)} back up`, detail: `Revive with ${healAmount} HP`, input }
            : { colour: input.target, label: input.target === hero ? 'Patch yourself up' : `Patch up ${heroName(input.target)}`, detail: `+${healAmount} HP`, input },
        ]
      : [],
  );
  if (heals.length) add('Patch up...', `+${healAmount} HP to a hurt hero${grid ? ` within ${healReach(ff, h)} steps` : ''}: pick who`, { targets: heals });
  const mixes = legal.flatMap((input): TargetOption[] => {
    if (input.act !== 'mix') return [];
    const mix = mixOf(state, input)!;
    const chance = grid && GRID.mixReach[mix.id] !== undefined ? `${hitChance(fight!, state, h, 'mix')} % to hit. ` : '';
    return [{ colour: input.partner, label: `${mix.name} with ${heroName(input.partner)}`, detail: `${chance}${isRerun(state, mix.id) ? `${mix.does} (a rerun: half ratings)` : mix.does}`, input }];
  });
  if (mixes.length) add('Mix...', 'Both heroes spend their turn on one combo: pick a partner', { targets: mixes });
  if (finaleReady(state)) {
    out.push({ key: 'f', label: 'SPECTRUM FINALE', detail: `All five, ${MIX.finaleCost} meter, ends the fight`, input: { hero, act: 'finale' } });
  }
  return out;
}

/** R49.3: a Greyling on the board by its place in the fight: "Greyling 3, angry mask". */
export function greylingName(state: BattleState, k: number): string {
  const q = state.squads?.[k];
  // R50: Achrom's ash soldiers are named for what they are.
  if (q?.bodies[0]?.ash) return `Ash soldier ${k + 1}`;
  return q ? `Greyling ${k + 1}, ${maskOf(q.unit)} mask` : `Greyling ${k + 1}`;
}

/** R9.3: one thing a hero can throw, and the tiles it can land on. */
export interface ThrowPick {
  /** The `who` of the throw: an ally's colour, or GREYLING_WHO + k for Greyling k (R49.3). */
  who: number;
  /** The ally's colour (picked by card or letter), or -1 for a squad (picked by its number key). */
  colour: number;
  key?: string;
  label: string;
  detail: string;
  tiles: number[];
}

/** R9.3: who the hero can throw now (on T), each with its landing tiles. Empty off the board, after moving, or for a hero who cannot act. */
export function heroThrows(fight: FightDef, state: BattleState, hero: number): ThrowPick[] {
  if (!onGrid(state)) return [];
  const h = state.heroes.find((x) => COLOURS.indexOf(x.colour) === hero);
  if (!h || !legalInputs(state, fight).some((i) => i.hero === hero && i.act === 'throw')) return [];
  const by = new Map<number, number[]>();
  for (const i of throwsFor(fight, state, h)) if (i.act === 'throw') by.set(i.who, [...(by.get(i.who) ?? []), i.to]);
  return [...by].map(([who, tiles]): ThrowPick => {
    if (who >= GREYLING_WHO) {
      const k = who - GREYLING_WHO;
      return { who, colour: -1, ...(k < 9 ? { key: String(k + 1) } : {}), label: `Throw ${greylingName(state, k)}`, detail: `${THROW.squadDmg} to it when it lands, up to ${THROW.reach} tiles away`, tiles };
    }
    const ally = state.heroes.find((x) => COLOURS.indexOf(x.colour) === who)!;
    const turn = ally.acted ? 'they have already acted' : 'they still get their turn';
    return { who, colour: who, label: `Throw ${heroName(who)}`, detail: `Onto a free tile up to ${THROW.reach} away; ${turn}`, tiles };
  });
}

/**
 * R8.9: the keyboard cursor's next tile among `tiles` from `cursor` in a
 * direction (0 up the screen toward the far row, 1 right, 2 down, 3 left):
 * the nearest one that lies that way, the straightest first. Stays put when
 * none does.
 */
export function nextCursor(tiles: readonly number[], cursor: number, dir: 0 | 1 | 2 | 3): number {
  const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][dir]!;
  const cx = tileX(cursor);
  const cy = tileY(cursor);
  let best = cursor;
  let bestScore = Infinity;
  for (const t of tiles) {
    const along = (tileX(t) - cx) * dx! + (tileY(t) - cy) * dy!;
    if (along <= 0) continue;
    const across = Math.abs((tileX(t) - cx) * dy! - (tileY(t) - cy) * dx!);
    const score = along + across * 2;
    if (score < bestScore || (score === bestScore && t < best)) {
      best = t;
      bestScore = score;
    }
  }
  return best;
}

/** R8.9: the tiles a hero may move to now (empty off the board, after moving, or while another hero is mid-turn). */
/** R48: the picked hero's moves split as XCOM shows them: tiles one walk reaches (blue), and those only a dash reaches (yellow). */
export function heroReach(fight: FightDef, state: BattleState, hero: number): { walk: number[]; dash: number[] } {
  const h = state.heroes.find((x) => COLOURS.indexOf(x.colour) === hero);
  if (!h || !onGrid(state)) return { walk: [], dash: [] };
  const moves = new Set(heroMoves(fight, state, hero));
  const { walk, dash } = walksFor(fight, state, h);
  return { walk: walk.filter((t) => moves.has(t)), dash: dash.filter((t) => moves.has(t)) };
}

/** R48: the way the hero would walk to `to` (tiles after their own), and whether it is a dash; null when `to` is not one of their moves. */
export function heroPath(fight: FightDef, state: BattleState, hero: number, to: number): { tiles: number[]; dash: boolean } | null {
  const h = state.heroes.find((x) => COLOURS.indexOf(x.colour) === hero);
  if (!h || !heroMoves(fight, state, hero).includes(to)) return null;
  return walkPath(fight, state, h, to);
}

export function heroMoves(fight: FightDef, state: BattleState, hero: number): number[] {
  if (!onGrid(state)) return [];
  return legalInputs(state, fight).flatMap((i) => (i.act === 'move' && i.hero === hero ? [i.to] : []));
}

/** The countdown to a monster's between-rounds gimmick (R4.2, R4.3), for the HUD. Null for a monster without one. */
export function gimmickLine(fight: FightDef, state: BattleState): string | null {
  const n = roundsToGimmick(fight, state.round);
  if (n === null || state.outcome !== 'ongoing') return null;
  const when = n === 1 ? 'at the end of this round' : `in ${n} rounds`;
  if (fight.monster.gimmick === 'recap') {
    const bits = (state.recapReel?.length ?? 0) + (state.recapPoses ?? 0);
    return `Gargolem stares ${when}: every suit turns to stone and comes off. Show it ${RECAP.dullBelow} fresh bits (mixes, poses) first, or the broadcast loses ratings: ${bits} so far.`;
  }
  if (fight.monster.gimmick === 'rerun') {
    const reel = state.reel ?? [];
    const name = (id: string) => MIXES.find((m) => m.id === id)?.name ?? id;
    if (reel.length === 0 && !(state.freshMixes?.length)) return `Nothing on its reel yet: it learns the first mix you show it.`;
    const fresh = state.freshMixes ?? [];
    const next = reel.length ? name(reel[(state.clips ?? 0) % reel.length]!) : name(fresh[0]!);
    const air = fresh.length ? `Jammed: you showed it ${fresh.map(name).join(' and ')}.` : 'A mix it has not seen jams the tape.';
    return `Replays ${next} ${when}. ${air} Reel (half ratings): ${reel.map(name).join(', ') || 'nothing'}.`;
  }
  if (fight.monster.gimmick === 'achrom') return `Lord Achrom drains the nearest suit ${when}. Guard to keep it. His mask halves any blow from the front.`;
  if (state.monster.tile !== undefined) return `Inklash touches the hero nearest it ${when}: their suit swaps with the suit of the hero nearest them. New colours, new mixes.`;
  return `Inklash retunes the suits ${when}: new colours, new mixes.`;
}

/** R26: the gimmick as a short HUD chip (a few words and the countdown); the full line goes in its hover text. Null when there is none. */
export function gimmickChip(fight: FightDef, state: BattleState): string | null {
  const n = roundsToGimmick(fight, state.round);
  if (n === null || state.outcome !== 'ongoing') return null;
  const when = n === 1 ? 'this round' : `in ${n}`;
  if (fight.monster.gimmick === 'recap') {
    const bits = (state.recapReel?.length ?? 0) + (state.recapPoses ?? 0);
    return `Stone stare ${when} · fresh bits ${Math.min(bits, RECAP.dullBelow)}/${RECAP.dullBelow}`;
  }
  if (fight.monster.gimmick === 'rerun') {
    const reel = state.reel ?? [];
    const fresh = state.freshMixes ?? [];
    if (reel.length === 0 && !fresh.length) return 'Learns the first mix you show it';
    const name = (id: string) => MIXES.find((m) => m.id === id)?.name ?? id;
    const next = reel.length ? name(reel[(state.clips ?? 0) % reel.length]!) : name(fresh[0]!);
    return fresh.length ? `Tape jammed · replays ${next} ${when}` : `Replays ${next} ${when} · a new mix jams it`;
  }
  if (fight.monster.gimmick === 'achrom') return `Drains a suit ${when} · Guard keeps it`;
  return `Swaps suits ${when}`;
}

/** Solvent watches every round: under this many ratings the fight has gone slack, and its wax heals it. */
export function laughLine(state: BattleState): { earned: number; needed: number } | null {
  if (state.monster.id !== 'laugh-track') return null;
  return { earned: state.roundRatings, needed: LAUGH.ratingsPerHero * state.heroes.length };
}

/** R59: each card's name and pilot line. Leon swings, Dolly jabs, Ingrid moves, Marco blocks and covers, Keisha hops and calls the super. */
export const GIANT_LABELS: Record<GiantAction, [string, string]> = {
  punch: ['Heavy', 'Leon, right arm'],
  guard: ['Block', 'Marco, torso: guards the robot, never the building'],
  finisher: ['Full Spectrum', 'All five: the super, once a fight'],
  jab: ['Jab', 'Dolly, left arm'],
  driver: ['Grove Driver', 'Leon, earned: a lunge that wins ground back'],
  flurry: ['Volt Flurry', 'Dolly, earned: two quick hits'],
  sweep: ['Sweep', 'Ingrid, legs: a perfect sweep stops a low blow'],
  step: ['Step up', 'Ingrid, legs: one step off the building'],
  cover: ['Cover', 'Marco, torso: take the building\'s blow in full'],
  hop: ['Hop', 'Keisha, wings: clears a low blow'],
};

/** The fight's moves (the Garage screen fits the parts). `def` may be as written: the fitted Colossus is read from the state. */
export function giantActions(written: GiantDef, state: GiantState): ActionOption[] {
  const def = giantDefFor(written, state);
  return giantInputs(written, state).flatMap((input): ActionOption[] => {
    if (isFit(input)) return [];
    const [label, detail] = GIANT_LABELS[input.titan];
    const shove = def.titan.fullShove ? 'shove back a full punch' : 'shove back';
    const take = (def.titan.guardShift ?? 1) >= 2 ? 'take a quarter' : 'take half';
    const d =
      input.titan === 'finisher'
        ? `${detail}: ${def.finisherDmg * 2} damage`
        : input.titan === 'punch'
          ? `${detail}: ${def.titan.punch[0]} to ${def.titan.punch[1]} damage${state.titan.charged ? ', charged' : ''}${state.titan.charged && def.titan.knockThrough && !state.knocked ? `, throws ${def.monster.name} through ${def.block ?? 'the empty block'}` : ''}`
          : input.titan === 'guard'
            ? `${detail}: ${take}, ${shove}; perfect parries${def.titan.guardCharges ? ', and charges the next heavy' : ''}`
            : detail;
    return [{ key: CARD_KEYS[input.titan], label, detail: d, input }];
  });
}

/** The finisher's name: the foam sword, or the spotlight once the studio spotlight is fitted (R5). */
export const finisherName = (def: GiantDef): string => (def.flairBonus ? 'Spotlight finish' : 'Foam sword');

export const finisherHint = (written: GiantDef, state: GiantState): string => {
  const def = giantDefFor(written, state);
  if (finisherOpen(written, state)) return `Full Spectrum is ready: ${finisherName(def).toLowerCase()}.`;
  if (limbsOf(def, state).length < LIMBS.length) return 'Full Spectrum needs all five pilots aboard.';
  return `Full Spectrum opens at ${superAt(def)} on the meter (${state.meter} now).`;
};

/** One thing for the stage to animate. */
export type Cue =
  | { kind: 'hero-strike'; hero: number; dmg: number }
  | { kind: 'hero-morph'; hero: number }
  | { kind: 'hero-pose'; hero: number }
  | { kind: 'hero-heal'; hero: number; target: number }
  | { kind: 'hero-distract'; hero: number }
  | { kind: 'mix'; hero: number; partner: number; hex: string; dmg: number }
  | { kind: 'finale'; dmg: number }
  | { kind: 'monster-hit'; target: number; dmg: number; aim?: number }
  | { kind: 'hero-down'; hero: number }
  | { kind: 'suit-break'; hero: number }
  | { kind: 'arrive'; hero: number }
  | { kind: 'monster-heal'; amount: number }
  | { kind: 'monster-burn'; dmg: number }
  | { kind: 'recap' }
  | { kind: 'retune' }
  | { kind: 'drain'; hero: number }
  | { kind: 'wax'; tiles: number[] }
  | { kind: 'melt' }
  | { kind: 'clip'; hex: string; booed: boolean }
  | { kind: 'won' }
  | { kind: 'lost' }
  | { kind: 'move'; hero: number; to: number; dash?: boolean }
  /** R40: the stakes and the XCOM / Into the Breach moves on the board. */
  | { kind: 'camera-hit'; camera: number; left: number; ratings: number; dmg: number; squad?: number }
  | { kind: 'camera-lost'; camera: number; last: boolean; ratings: number }
  | { kind: 'crew-heal'; hero: number; camera: number; amount: number }
  | { kind: 'cover-camera'; hero: number; camera: number; dmg: number }
  | { kind: 'caught'; squad: number; destroyed: number[] }
  | { kind: 'push'; hero: number; from: number; to: number; slam: number; pulled?: boolean }
  | { kind: 'splash'; hero: number; at: number; what: 'monster' | 'squad' | 'shard' | 'hero' | 'camera'; dmg: number }
  | { kind: 'shoot'; hero: number; at: number; what: 'monster' | 'squad' | 'shard'; dmg: number }
  | { kind: 'watch'; hero: number }
  | { kind: 'overwatch'; hero: number; at: number; dmg: number }
  | { kind: 'in-cover'; hero: number }
  | { kind: 'bolt'; at: number }
  | { kind: 'squad-throw'; squad: number; target: number; dmg: number }
  | { kind: 'stalk'; to: number; aims: number[][] }
  | { kind: 'miss'; hero: number }
  | { kind: 'flank'; hero: number; angle: 'side' | 'back' }
  | { kind: 'team'; hero: number; dmg: number }
  | { kind: 'guard'; hero: number }
  | { kind: 'squad-hit'; hero: number; squad: number; body: number; dmg: number; fate: 'standing' | 'downed' | 'destroyed' }
  | { kind: 'squad-attack'; squad: number; target: number; dmg: number; boo?: number }
  /** R64: the Crying mask's grab (the hero cannot walk next round) and the Disgusted mask's shove. */
  | { kind: 'squad-grab'; squad: number; target: number }
  | { kind: 'squad-shove'; squad: number; target: number; to: number }
  | { kind: 'squad-move'; squad: number; from: number; to: number }
  | { kind: 'shard-hit'; hero: number; shard: number; left: number }
  | { kind: 'shatter'; shard: number; colour: number; tiles: number[]; monster: number }
  | { kind: 'throw'; hero: number; who: number; from: number; to: number }
  | { kind: 'rescue'; hero: number; k: number }
  | { kind: 'greyed'; k: number }
  | { kind: 'titan-punch'; dmg: number; charged: boolean }
  | { kind: 'titan-guard'; dmg: number }
  | { kind: 'titan-charge' }
  | { kind: 'titan-finisher'; dmg: number }
  | { kind: 'giant-hit'; target: 'titan' | 'building'; dmg: number }
  | { kind: 'building-falls' }
  | { kind: 'knock-through'; dmg: number }
  | { kind: 'brace'; held: number }
  | { kind: 'domes'; held: number }
  | { kind: 'aim'; target: 'titan' | 'building' };

export function battleCues(events: readonly BattleEvent[]): Cue[] {
  return events.flatMap((e): Cue[] => {
    switch (e.e) {
      case 'strike':
        return [{ kind: 'hero-strike', hero: e.hero, dmg: e.dmg }];
      case 'morph':
        return [{ kind: 'hero-morph', hero: e.hero }];
      case 'play':
        return [{ kind: 'hero-pose', hero: e.hero }];
      case 'heal':
        return [{ kind: 'hero-heal', hero: e.hero, target: e.target }];
      case 'distract':
        return [{ kind: 'hero-distract', hero: e.hero }];
      case 'mix':
        return [{ kind: 'mix', hero: e.hero, partner: e.partner, hex: MIXES.find((m) => m.id === e.mix)!.hex, dmg: e.dmg }];
      case 'finale':
        return [{ kind: 'finale', dmg: e.dmg }];
      case 'monster-hit':
        return [e.aim === undefined ? { kind: 'monster-hit', target: e.target, dmg: e.dmg } : { kind: 'monster-hit', target: e.target, dmg: e.dmg, aim: e.aim }];
      case 'down':
        return [{ kind: 'hero-down', hero: e.hero }];
      case 'suit-break':
        return [{ kind: 'suit-break', hero: e.hero }];
      case 'arrive':
        return [{ kind: 'arrive', hero: e.hero }];
      case 'laugh':
        return [{ kind: 'monster-heal', amount: e.heal }];
      case 'burn':
        return [{ kind: 'monster-burn', dmg: e.dmg }];
      case 'recap':
        return [{ kind: 'recap' }];
      case 'retune':
        return [{ kind: 'retune' }];
      case 'wax':
        return [{ kind: 'wax', tiles: e.tiles }];
      case 'melt':
        return [{ kind: 'melt' }];
      case 'drain':
        return e.held ? [{ kind: 'guard', hero: e.hero }] : [{ kind: 'drain', hero: e.hero }];
      case 'clip':
        return [{ kind: 'clip', hex: MIXES.find((m) => m.id === e.mix)!.hex, booed: e.booed }];
      case 'won':
        return [{ kind: 'won' }];
      case 'lost':
        return [{ kind: 'lost' }];
      case 'move':
        return [e.dash ? { kind: 'move', hero: e.hero, to: e.to, dash: true } : { kind: 'move', hero: e.hero, to: e.to }];
      case 'camera-hit':
        return [{ kind: 'camera-hit', camera: e.camera, left: e.left, ratings: e.ratings, dmg: e.dmg, ...(e.squad !== undefined ? { squad: e.squad } : {}) }];
      case 'camera-lost':
        return [{ kind: 'camera-lost', camera: e.camera, last: e.last, ratings: e.ratings }];
      case 'crew-heal':
        return [{ kind: 'crew-heal', hero: e.hero, camera: e.camera, amount: e.amount }];
      case 'cover':
        return [{ kind: 'cover-camera', hero: e.hero, camera: e.camera, dmg: e.dmg }];
      case 'caught':
        return [{ kind: 'caught', squad: e.squad, destroyed: e.destroyed }];
      case 'push':
        return [{ kind: 'push', hero: e.hero, from: e.from, to: e.to, slam: e.slam }];
      case 'shoot':
        return [{ kind: 'shoot', hero: e.hero, at: e.at, what: e.what, dmg: e.dmg }];
      // R62: the weapons' own effects.
      case 'splash':
        return [{ kind: 'splash', hero: e.hero, at: e.at, what: e.what, dmg: e.dmg }];
      case 'pull':
        return [{ kind: 'push', hero: e.hero, from: e.from, to: e.to, slam: 0, pulled: true }];
      case 'glow':
        return [{ kind: 'guard', hero: e.target }];
      case 'watch':
        return [{ kind: 'watch', hero: e.hero }];
      case 'overwatch':
        return [{ kind: 'overwatch', hero: e.hero, at: e.at, dmg: e.dmg }];
      case 'in-cover':
        return [{ kind: 'in-cover', hero: e.hero }];
      // R42: the crew's skills reuse the cues they look like.
      case 'riposte':
        return [{ kind: 'hero-strike', hero: e.hero, dmg: e.dmg }];
      case 'lift':
        return [{ kind: 'hero-heal', hero: e.hero, target: e.target }];
      case 'second-wind':
        return [{ kind: 'hero-pose', hero: e.hero }];
      case 'bolt':
        return [{ kind: 'bolt', at: e.at }];
      case 'squad-throw':
        return [{ kind: 'squad-throw', squad: e.squad, target: e.target, dmg: e.dmg }];
      case 'stalk':
        return [{ kind: 'stalk', to: e.to, aims: e.aims }];
      case 'miss':
        return [{ kind: 'miss', hero: e.hero }];
      case 'flank':
        return [{ kind: 'flank', hero: e.hero, angle: e.angle }];
      case 'team':
        return [{ kind: 'team', hero: e.hero, dmg: e.dmg }];
      case 'guard':
        return [{ kind: 'guard', hero: e.hero }];
      case 'squad-hit':
        return [{ kind: 'squad-hit', hero: e.hero, squad: e.squad, body: e.body, dmg: e.dmg, fate: e.fate }];
      case 'squad-attack':
        if (e.held) return [{ kind: 'squad-grab', squad: e.squad, target: e.target }];
        if (e.shove !== undefined) return [{ kind: 'squad-shove', squad: e.squad, target: e.target, to: e.shove }];
        return [{ kind: 'squad-attack', squad: e.squad, target: e.target, dmg: e.dmg, ...(e.boo ? { boo: e.boo } : {}) }];
      case 'squad-move':
        return [{ kind: 'squad-move', squad: e.squad, from: e.from, to: e.to }];
      case 'shard-hit':
        return [{ kind: 'shard-hit', hero: e.hero, shard: e.shard, left: e.left }];
      case 'shatter':
        return [{ kind: 'shatter', shard: e.shard, colour: e.colour, tiles: e.tiles, monster: e.monster }];
      case 'throw':
        return [{ kind: 'throw', hero: e.hero, who: e.who, from: e.from, to: e.to }];
      case 'rescue':
        return [{ kind: 'rescue', hero: e.hero, k: e.k }];
      case 'greyed':
        return [{ kind: 'greyed', k: e.k }];
      default:
        return [];
    }
  });
}

export function giantCues(events: readonly GiantEvent[]): Cue[] {
  return events.flatMap((e): Cue[] => {
    switch (e.e) {
      case 'punch':
        return [{ kind: 'titan-punch', dmg: e.dmg, charged: e.charged }];
      case 'guard':
        return [{ kind: 'titan-guard', dmg: e.dmg }];
      case 'finisher':
        return [{ kind: 'titan-finisher', dmg: e.dmg }];
      case 'cover':
      case 'hop':
      case 'step':
        return [{ kind: 'titan-charge' }];
      case 'giant-hit':
        return [{ kind: 'giant-hit', target: e.target, dmg: e.dmg }];
      case 'building-falls':
        return [{ kind: 'building-falls' }];
      case 'knock-through':
        return [{ kind: 'knock-through', dmg: e.dmg }];
      case 'brace':
        return [{ kind: 'brace', held: e.held }];
      case 'domes':
        return [{ kind: 'domes', held: e.held }];
      case 'aim':
        return [{ kind: 'aim', target: e.target }];
      case 'won':
        return [{ kind: 'won' }];
      case 'lost':
        return [{ kind: 'lost' }];
      default:
        return [];
    }
  });
}

/** Captions for the giant fight's log line. */
export function describeGiantEvent(def: GiantDef, e: GiantEvent): string | null {
  switch (e.e) {
    case 'punch':
      if (e.card && e.card !== 'punch') return `${GIANT_LABELS[e.card][0]}${e.timing === 2 ? ', perfect,' : e.timing === 0 ? ', sloppy,' : ''} for ${e.dmg}.`;
      if (e.charged && (def.titan.chargedTimes ?? 2) > 2) return `The Siege Shell's drill bites! ${e.dmg} damage.`;
      if (def.titan.twin) return e.charged ? `A charged double strike! ${e.dmg} damage.` : `The Sky Form strikes twice for ${e.dmg}.`;
      return e.charged ? `A charged punch! ${e.dmg} damage.` : `The Colossus punches for ${e.dmg}.`;
    case 'guard':
      return e.perfect ? `Marco reads it: a perfect block, and a shove for ${e.dmg}.` : `The Colossus blocks and shoves back for ${e.dmg}.`;
    case 'cover':
      return `Marco plants the Colossus in front of ${def.building.name}.`;
    case 'hop':
      return 'Keisha lifts the Colossus off the ground.';
    case 'step':
      return e.to === 0 ? 'Ingrid walks the Colossus off the building.' : 'Ingrid wins a step back.';
    case 'pushed':
      return e.to >= 3 ? `The Colossus is pinned against ${def.building.name}!` : 'The blow drives the Colossus back a step.';
    case 'stuffed':
      return e.lane === 'building' ? `The heavy lands first: ${def.monster.name}'s strike at ${def.building.name} never comes.` : `The sweep takes its feet: the low blow never lands.`;
    case 'dodged':
      return 'The blow sweeps under the Colossus.';
    case 'closeup':
      return 'The camera crew catches the parry in a close-up.';
    case 'lift':
      return `The Greylings brace ${def.building.name}: it takes ${e.held} less.`;
    case 'meter':
      return null;
    case 'finisher':
      return `Full Spectrum! All five pilots call it. ${e.dmg} damage.`;
    case 'fit':
      return `${def.titan.name} stands up: ${e.hp} HP.`;
    case 'domes':
      return `The Guardian's shoulder domes take the blow: ${def.building.name} is untouched.`;
    case 'knock-through':
      return `The wrecking arm throws ${def.monster.name} clean through ${def.block ?? 'the empty block'}! ${e.dmg} more damage.`;
    case 'brace':
      return `The scaffold brace holds: ${def.building.name} takes ${e.held} less.`;
    case 'giant-hit':
      if (e.target === 'building') return e.corner ? `The Colossus is slammed into ${def.building.name}: ${e.dmg} damage to it.` : `${def.monster.name} smashes ${def.building.name} for ${e.dmg}.`;
      if (e.covered) return `The Colossus takes the building's blow in full: ${e.dmg}. ${def.building.name} is untouched.`;
      if (e.guarded && e.dmg === 0) return `Parried! The next heavy is charged.`;
      return `${def.monster.name} hits the Colossus ${e.lane === 'low' ? 'low ' : ''}for ${e.dmg}${e.guarded ? ' (blocked)' : ''}.`;
    case 'building-falls':
      return `${def.building.name} comes down, live on air.`;
    case 'aim':
      return e.target === 'building' ? `${def.monster.name} turns toward ${def.building.name}! Cover it, or stop it with a perfect heavy.` : e.lane === 'low' ? `${def.monster.name} drops low: hop, sweep or block.` : `${def.monster.name} winds up high: block it.`;
    case 'won':
      return `${def.monster.name} falls. Roll credits!`;
    case 'lost':
      return e.why === 'titan-down' ? 'The Colossus goes down in a cloud of foam.' : 'The network cuts the feed.';
    case 'ratings':
      return e.amount >= 0 ? null : `${-e.amount} ratings lost.`;
    case 'round':
      return null;
  }
}

/** The end card's report rows: popularity first, then how the mission went. R50: `note` is the episode's Royce's note, the Greylings it asked to finish. */
export function reportRows(report: import('../../sim/episode').ReportCard, note?: number): [string, string][] {
  const finished = report.greylings?.finished?.length ?? 0;
  return [
    ['Ratings', String(report.ratings)],
    ['Rounds played', String(report.rounds)],
    ['Retakes', String(report.retries)],
    ['Colour mixes found', report.mixesFound.length ? `${report.mixesFound.length} (${report.mixesFound.join(', ')})` : '0'],
    ['Heroes downed', String(report.heroesDowned)],
    ['Suits broken', String(report.suitBreaks)],
    ['Damage taken', `${report.damageTaken} HP`],
    ['City damage', String(report.cityDamage)],
    ['Buildings saved', `${report.buildingsSaved} saved, ${report.buildingsLost} lost`],
    ...(report.greylings ? [['Greylings', `${report.greylings.met.length} met, ${report.greylings.lost.length} destroyed (they will not come home)`] as [string, string]] : []),
    ...(note ? [["Royce's note", `Finish ${note} on camera. You finished ${finished}: ${report.noteBonus ? `kept, +${report.noteBonus} ratings` : 'not kept'}`] as [string, string]] : []),
  ];
}

/** R42: "Brawler: Haymaker, Tumble" for a hero with a job in this fight; empty without one. */
export function jobLine(fight: FightDef, colour: Colour): string {
  const b = fight.crew?.[colour];
  if (!b) return '';
  const def = JOB_DEFS[b.job];
  const names = skillsOf(b).map((id) => def.ranks.flatMap((r) => [...r]).find((s) => s.id === id)!.name);
  return names.length ? `${def.name}: ${names.join(', ')}` : def.name;
}
