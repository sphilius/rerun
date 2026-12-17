import type { Crew } from './jobs';
import type { RngState } from '../rng';
import type { Mask } from './masks';

/** The five colours, in turn order. A colour's index is how inputs and share codes name a hero. */
export const COLOURS = ['red', 'blue', 'yellow', 'green', 'pink'] as const;
export type Colour = (typeof COLOURS)[number];

/**
 * One fight: who is in it and what they face. Episodes add one hero at a time, so
 * the roster is set per fight. `audience` (the ratings-feed dial, R4) and `parts`
 * (Colossus parts, R5) are carried now so later batches need no format change;
 * nothing reads them in R1.
 */
export interface FightDef {
  /** Lower-case id; the rules id becomes `battle-<id>`. */
  id: string;
  heroes: readonly Colour[];
  /** Heroes who run in mid-fight, by the round they join at its start (Blue in the Pilot). Everyone else starts the fight. */
  arrivals?: Partial<Record<Colour, number>>;
  monster: MonsterDef;
  /** The feed is cut after this round and the fight is lost. */
  maxRounds: number;
  audience: number;
  parts: readonly string[];
  /** R6, Loopwyrm: the mixes it has seen you use this season, most used first. Its reel at the start of the fight. */
  reel?: readonly MixId[];
  /** R8: the stage set (grid.ts SETS) the fight is played on. A fight without one is the R1 battle with no board. */
  set?: string;
  /**
   * R8.5, grid fights: the Greyling squads on the board, by their unit number in
   * the season's roster (0 to 70). Unit u is bodies 3u, 3u + 1 and 3u + 2.
   */
  squads?: readonly number[];
  /**
   * R50, Achrom's ash soldiers (episodes 7 and 8): this many Greylings the crew
   * finished earlier in the season, put back together out of their ash. They
   * stand beside the squads, harder to bring down, and they are already lost:
   * nothing they do counts toward who comes home. Absent: none.
   */
  ash?: number;
  /**
   * R62 (owner, 16 Dec): friendly fire, a difficulty setting, on by default
   * (absent). On, a shot that passes or lobs over allies hurts each one for
   * WEAPON.friendly, the torch's burn and the sparkler's arcs reach allies and
   * camera crews too. `false` spares them. Part of the rules id (`-n`).
   */
  friendlyFire?: false;
  /** R9.2: the tiles of the violet shards on the board. A shard drains the colour of its own tile. */
  shards?: readonly number[];
  /** R18.3, a rescue: tiles where people are trapped. A hero who steps onto one brings them out; a Greyling squad next to one greys them first. */
  trapped?: readonly number[];
  /** R46.1: each camera operator's HP (CAMERA.hp when absent). */
  cameraHp?: number;
  /** R46.2: how many camera crews film this fight, 1 to 4, on the set's first camera spots (CAMERA.count when absent). */
  cameras?: number;
  /** R18.2, an investigation that found the hide: the squads and the Greylings' leader start facing away from the crew. */
  ambush?: boolean;
  /** R42: each hero's job and rank skills (src/sim/battle/jobs.ts), built in from the Garage. Absent plays as before. */
  crew?: Crew;
}

/** R18.3: a trapped person on the board, until a hero reaches them or a squad does. */
export interface TrappedState {
  tile: number;
  fate: 'waiting' | 'saved' | 'lost';
}

/** R9.2: a violet shard on the board, until it breaks (hp 0). */
export interface ShardState {
  tile: number;
  hp: number;
}

/** One Greyling: a person from the 2006 audience. Only a body that is not destroyed comes home. */
export interface BodyState {
  id: number;
  hp: number;
  fate: 'standing' | 'downed' | 'destroyed';
  /**
   * R40: what destroyed this body, once it is: `finish` a hero finished it on
   * the floor, `monster` the monster's aim or shot caught it, `push` or
   * `friendly` a slam or a hero's own fire (kept for the story; nothing in the
   * rules does that yet).
   */
  cause?: 'finish' | 'monster' | 'push' | 'friendly';
  /** R40: a hero's blow, shot, throw, slam or shard chain has hit this body; absent means none has ("avoided" when it still stands at the end). */
  touched?: boolean;
  /** R50: one of Achrom's ash soldiers (FightDef.ash), not a person who can still come home; its id is past the 213. */
  ash?: true;
}

/** R8.5: a squad of three Greylings on one tile, front body first. It moves and attacks as one. */
export interface SquadState {
  unit: number;
  tile: number;
  facing: number;
  bodies: BodyState[];
  /** R64, Angry mask (the Heckler): the colour index of the hero who last hurt it; it goes after them. */
  grudge?: number;
}

export interface MonsterDef {
  id: string;
  name: string;
  hp: number;
  /** Inclusive damage range of its attack. */
  hit: readonly [number, number];
  /** Attacks per round, each on its own target roll. */
  attacks: number;
  /**
   * What the monster does to the show (R4.2). Solvent's healing is
   * keyed on its id, as in R1; later monsters name theirs here.
   * `recap`: every few rounds "Previously on..." and every suit comes off.
   * `static`: every few rounds the suits are retuned to new colours.
   * `rerun` (R6): mixes on its reel are reruns, and every few rounds it airs one back at the team.
   * `quills` (R50, Rustquill): every few rounds it hurts every hero next to it.
   * `rewind` (R50, Spoolwick): every few rounds it wins back the damage taken since its last rewind, up to a cap.
   */
  gimmick?: 'recap' | 'static' | 'rerun' | 'achrom' | 'quills' | 'rewind';
  /**
   * R8, grid fights: the shape of tiles each attack marks around the hero it
   * aims at. `single` the hero's tile; `line` three along the monster's line
   * of sight; `cross` the tile and its four neighbours; `cone` the tile, the
   * one behind it and both sides; `pair` the hero's tile and another hero's.
   * Absent means `single`.
   */
  pattern?: 'single' | 'line' | 'cross' | 'cone' | 'pair';
  /**
   * R40.5, grid fights: how many of its aims each round (the last ones) are
   * shots instead (Into the Breach): a bolt fired along a row or a column from
   * the monster that hits the first thing in its way (a hero, a squad, a
   * camera, a shard) or stops at a crate. Absent is none.
   */
  shots?: number;
}

export interface HeroState {
  colour: Colour;
  hp: number;
  maxHp: number;
  morphed: boolean;
  down: boolean;
  /** Has taken their action this round. */
  acted: boolean;
  /**
   * The colour of the suit this hero wears, when it is not their own (Inklash
   * retunes the suits, R4). Absent means their own colour, so a fight without
   * Inklash hashes exactly as before. Mixes are made from the two suits.
   */
  suit?: number;
  /** R8, grid fights only: the tile the hero stands on. */
  tile?: number;
  /** R8: has walked this round. */
  moved?: boolean;
  /**
   * R40.1, grid fights only: actions spent this round. A hero on the board has
   * GRID.actions a round: a walk, a strike, a pose, a guard each take one. Absent is none.
   */
  spent?: number;
  /** R8.3: braced this round, so the monster's hits on them are halved. */
  guard?: boolean;
  /** R40.4: on overwatch this round: the first step the monster takes into this hero's reach draws a shot. */
  watch?: boolean;
  /** R49.2: covering this camera's operator this round: every blow meant for them lands on this hero, at full damage. */
  cover?: number;
  /** R64, Crying mask (the Mourner): grabbed, so this hero cannot walk or dash in this round. */
  heldRound?: number;
  /** R42 Flurry: strikes on the monster landed this turn. */
  struck?: number;
  /** R42: once-a-fight skills already spent (Second Wind). */
  used?: string[];
}

export interface MonsterState {
  id: string;
  hp: number;
  maxHp: number;
  /** Colour index of the hero drawing its next attack, or -1. */
  distractedBy: number;
  /** Rounds of burn left, and the damage each deals at the end of a round (Sunburst). */
  burn: number;
  burnDmg: number;
  /** Skips its next attack (Amber Quake). */
  stunned: boolean;
  /** Its next attacks that are halved (Seafoam Shield). */
  shield: number;
  /** The next hero hit on it does double (Lilac Lock). */
  exposed: boolean;
  /** R8, grid fights only: the tile it stands on and the way it faces. */
  tile?: number;
  facing?: number;
  /** R8.3: the tiles each of its next attacks will hit, shown to the player a round ahead. */
  aims?: number[][];
  /** R40.5: which of the aims are shots (their tiles run out from the monster in flight order). */
  shots?: number[];
  /** R42 Pin Down: it does not walk at the end of this round. */
  pinned?: boolean;
  /** R64: its HP when it last walked, so its walk can tell whether it was hit since (Solvent backs off, Inklash blinks). */
  lastHp?: number;
}

export type MixId = 'violet' | 'sunburst' | 'amber' | 'ruby' | 'seafoam' | 'teal' | 'lilac' | 'lime' | 'coral' | 'mint';

export type Outcome = 'ongoing' | 'won' | 'lost';

/** What happened during the last input, for the screen and the log. Plain data, part of the hashed state. */
export type BattleEvent =
  | { e: 'strike'; hero: number; dmg: number }
  | { e: 'morph'; hero: number }
  | { e: 'play'; hero: number; meter: number; pose: boolean }
  | { e: 'distract'; hero: number }
  | { e: 'heal'; hero: number; target: number; amount: number }
  /** On the board (R8.10), `aim` is which shown aim landed it: the hits of one aim play together. */
  | { e: 'monster-hit'; target: number; dmg: number; aim?: number }
  | { e: 'suit-break'; hero: number }
  | { e: 'down'; hero: number }
  | { e: 'round'; round: number; meter: number }
  | { e: 'arrive'; hero: number }
  /** R8: a hero's attack missed (grid fights roll to hit). */
  | { e: 'miss'; hero: number }
  /** R8: a hit from the side or from behind, which does more. */
  | { e: 'flank'; hero: number; angle: 'side' | 'back' }
  /** R8.5: a hero hit a Greyling (`body` is its roster id); `fate` is what became of it. */
  | { e: 'squad-hit'; hero: number; squad: number; body: number; dmg: number; fate: 'standing' | 'downed' | 'destroyed' }
  /** R8.5: a squad hit a hero, one blow per body standing. */
  /**
   * R64: `mood` is the Greyling's mask (absent for ash soldiers); the Crying
   * mask's grab holds the hero in place next round (`held`), the Disgusted
   * mask's shove moves them a tile (`shove`, the tile) and its boos cost ratings (`boo`).
   */
  | { e: 'squad-attack'; squad: number; target: number; dmg: number; mood?: Mask; held?: true; shove?: number; boo?: number }
  /** R8.5: a squad walked and drained the tile it left to grey. */
  | { e: 'squad-move'; squad: number; from: number; to: number; mood?: Mask }
  /** R8.4: an ally next to the striker joined in. */
  | { e: 'team'; hero: number; dmg: number }
  /** R8.3: a hero braced. */
  | { e: 'guard'; hero: number }
  /** R8.3: the monster walked, then marked the tiles its next attacks will hit. */
  | { e: 'stalk'; from: number; to: number; aims: number[][] }
  /** R8: a hero walked from one tile to another. */
  | { e: 'move'; hero: number; from: number; to: number; dash?: boolean }
  | { e: 'ratings'; points: number; why: RatingReason }
  | { e: 'mix'; mix: MixId; hero: number; partner: number; dmg: number }
  | { e: 'finale'; hero: number; dmg: number }
  | { e: 'burn'; dmg: number }
  | { e: 'stunned' }
  | { e: 'shielded'; dmg: number }
  | { e: 'meter'; amount: number }
  | { e: 'revive'; hero: number; hp: number }
  | { e: 'laugh'; heal: number }
  /** "Previously on...": the suits came off; `mixes` is how many different mixes the recap showed (and paid for). */
  | { e: 'recap'; unsuited: number; mixes: number; poses: number; dull: boolean }
  /** Inklash retuned the suits: hero `heroes[i]` now wears `suits[i]` (colour indexes). */
  | { e: 'retune'; heroes: number[]; suits: number[] }
  /** R8.12: Solvent's wax set on these tiles (`wax`), or Sunburst melted it all (`melt`). */
  | { e: 'wax'; tiles: number[] }
  | { e: 'melt'; tiles: number[] }
  /** R8.11: Lord Achrom drained a hero's colour and the suit came off (`held`: they braced, and kept it). */
  | { e: 'drain'; hero: number; held: boolean }
  | { e: 'quills'; heroes: number[] }
  | { e: 'rewind'; hp: number }
  /** R6: Loopwyrm airs a clip of `mix` from its reel; `booed` when a fresh mix since the last clip upstaged it, and then it `learned` those mixes. */
  | { e: 'clip'; mix: MixId; booed: boolean; learned: MixId[] }
  /** R9.2: a hero struck shard `shard`; `left` is its HP after. */
  | { e: 'shard-hit'; hero: number; shard: number; dmg: number; left: number }
  /** R9.2: a shard broke and its colour came back in a chain: the Greylings it caught (`bodies`, roster ids) and what the monster took. */
  | { e: 'shatter'; shard: number; colour: number; tiles: number[]; bodies: number[]; monster: number }
  /** R9.3: a hero threw an ally (`who` 0 to 4) or a squad (`who` 5 or 6); a thrown squad's standing bodies take `dmg` each on landing. */
  | { e: 'throw'; hero: number; who: number; from: number; to: number; dmg: number }
  /** R18.3: a hero stepped onto a trapped person (`k` in the fight's order) and brought them out. */
  | { e: 'rescue'; hero: number; k: number }
  /** R18.3: a squad reached a trapped person first. */
  | { e: 'greyed'; k: number }
  /** R40.2: an aim (`aim`) landed on camera `camera`: the meter and the show lost this much. R46.1: its operator took `dmg` and has `left` HP; a squad's blows (`squad`) come with aim -1. */
  | { e: 'camera-hit'; camera: number; aim: number; meter: number; ratings: number; left: number; dmg: number; squad?: number }
  /** R49.2: hero `hero` is covering camera `camera`'s operator this round. */
  | { e: 'shield-crew'; hero: number; camera: number }
  /** R46.1: camera `camera`'s operator went down and the camera went dark: the show lost `ratings`; `last` when no camera is left rolling. */
  | { e: 'camera-lost'; camera: number; ratings: number; last: boolean }
  /** R46.1: a hero patched up camera `camera`'s operator. */
  | { e: 'crew-heal'; hero: number; camera: number; amount: number }
  /** R40.2: braced hero `hero` stepped in front of camera `camera` and took aim `aim` for it. */
  | { e: 'cover'; hero: number; camera: number; aim: number; dmg: number }
  /** R42: the crew's skills at work. */
  | { e: 'riposte'; hero: number; dmg: number }
  | { e: 'second-wind'; hero: number }
  | { e: 'lift'; hero: number; target: number; amount: number }
  | { e: 'pinned'; hero: number }
  /** R40.2: squad `squad` stood in aim `aim`; `bodies` are the roster ids hit, `destroyed` those it destroyed. */
  | { e: 'caught'; squad: number; aim: number; dmg: number; bodies: number[]; destroyed: number[]; ratings: number }
  /** R40.3: a strike shoved the monster from one tile to another (`to` equals `from` when it slammed into something and took `slam`). */
  | { e: 'push'; hero: number; from: number; to: number; slam: number }
  /** R40.3: a hero's blaster bolt flew from `from` along `dir` and stopped at `at`; `dmg` 0 is a miss. `what` is what it hit. */
  | { e: 'shoot'; hero: number; from: number; at: number; dir: number; what: 'monster' | 'squad' | 'shard'; dmg: number }
  /** R62: the Kiln Torch's burn or the Encore Sparkler's arc reached `at` and did `dmg` to what stood there. */
  | { e: 'splash'; hero: number; at: number; what: 'monster' | 'squad' | 'shard' | 'hero' | 'camera'; dmg: number }
  /** R62: the Undertow Reel drew the monster from one tile to the next, toward the hero. */
  | { e: 'pull'; hero: number; from: number; to: number }
  /** R62: the Afterglow Lens passed through hero `target` and braced them. */
  | { e: 'glow'; hero: number; target: number }
  /** R40.4: a hero went on overwatch. */
  | { e: 'watch'; hero: number }
  /** R40.4: an overwatch shot as the monster stepped to `at`; `dmg` 0 is a miss. */
  | { e: 'overwatch'; hero: number; at: number; dmg: number }
  /** R40.2: a hero in the aim stood behind cover (a crate or a shard on the monster's side), so it took half. */
  | { e: 'in-cover'; hero: number; aim: number }
  /** R40.5: a monster's shot flew out along its aim and stopped at `at` (the board's edge, a crate, or what it hit). */
  | { e: 'bolt'; aim: number; at: number }
  /** R40.5: a Greyling squad threw debris along a row or a column at a hero up to 3 tiles off. */
  | { e: 'squad-throw'; squad: number; target: number; dmg: number }
  | { e: 'won' }
  | { e: 'lost'; why: 'wiped' | 'feed-cut' };

export type RatingReason = 'action' | 'risk' | 'new-mix' | 'flair' | 'comeback' | 'win' | 'recap' | 'booed' | 'flank' | 'height' | 'team' | 'dodge' | 'finish' | 'panel' | 'chain' | 'throw' | 'rescue' | 'push' | 'blaster' | 'overwatch' | 'cover';

/** How the final blow landed, which decides the flair bonus. */
export type Blow = 'strike' | 'mix' | 'finale' | 'burn';

export interface BattleState {
  fight: string;
  round: number;
  meter: number;
  /** Ratings earned this fight; the score of a win. */
  ratings: number;
  /** R64: the colour index of the hero who last played to the cameras or posed; the Disgusted mask (the Critic) goes after them. */
  lastPlay?: number;
  /** Ratings earned this round, which Solvent watches. */
  roundRatings: number;
  /** The team fell below the comeback line at some point, so a win now is a comeback. */
  comeback: boolean;
  /** Each mix the first time it was used this fight, in order. */
  mixesUsed: MixId[];
  /** The mix used most recently and the round it was used, so the same mix two rounds running (a rerun) pays less. */
  lastMix: MixId | '';
  lastMixRound: number;
  /** The different mixes used since the last recap, which the next recap shows (Gargolem only; absent otherwise). */
  recapReel?: MixId[];
  /** Poses struck since the last recap, which it shows too (Gargolem only). */
  recapPoses?: number;
  /** R6, Loopwyrm only: its reel (mixes the audience has seen), which grows with every fresh mix it is shown. */
  reel?: MixId[];
  /** R6: fresh mixes (not on the reel) shown since its last clip; they boo the next clip off, and it learns them. */
  freshMixes?: MixId[];
  /** R6: how many clips it has aired or tried to, which picks the next clip from the reel. */
  clips?: number;
  /** R50, Spoolwick: its HP at its last rewind (absent until the first one). */
  spoolMark?: number;
  heroes: HeroState[];
  monster: MonsterState;
  /** R8, grid fights only: the colour index of the hero who has moved and must act next, or -1. */
  moving?: number;
  /** R8.5: the Greyling squads, and the tiles they have drained to grey. */
  squads?: SquadState[];
  /** R8.12, Solvent on the board: the tiles its wax has set on. */
  wax?: number[];
  grey?: number[];
  /** R9.2: the violet shards, in the fight's order (a broken one stays with hp 0, so its number never moves). */
  shards?: ShardState[];
  /** R18.3: the trapped people of a rescue, in the fight's order. */
  trapped?: TrappedState[];
  /** R40.2: the tiles of the two studio cameras (they never move, and a dark one still stands there). */
  cameras?: number[];
  /** R40.2: each camera's hits left; R46.1: its operator's HP; at 0 it is dark. */
  cameraHp?: number[];
  /** R46.1: an operator's full HP, for the bar over their head and the heal cap. */
  cameraMax?: number;
  outcome: Outcome;
  events: BattleEvent[];
  rng: RngState;
  /**
   * R33: heroes still to arrive who were in their suits when the episode's last fight was won, so they run in suited.
   * Absent when there are none, so every other fight hashes exactly as before.
   */
  arriveSuited?: Colour[];
}

/**
 * What a hero does. `target` and `partner` are colour indexes (0 red to 4 pink),
 * so an input means the same thing in every fight.
 */
export type BattleAction =
  /** `target` 1 or 2 strikes that Greyling squad (R8.5), 3 or 4 that violet shard (R9.2); absent strikes the monster. */
  | { act: 'strike'; target?: number }
  | { act: 'morph' }
  | { act: 'play' }
  | { act: 'distract' }
  /** `target` a colour index, or (R46.1, grid fights) 5: the camera operator next to you with the least HP. */
  | { act: 'heal'; target: number }
  /** Both heroes spend their turn on the mix of their two colours. Both must be morphed. */
  | { act: 'mix'; partner: number }
  /** The white finisher: all five morphed, the whole round. Called by the first hero in colour order. */
  | { act: 'finale' }
  /** R8.3, grid fights only: brace against the monster's shown attack; its hits on this hero are halved this round. */
  | { act: 'guard' }
  /** R40.4, grid fights only: overwatch, for the rest of the turn: shoot the monster when it steps into reach. */
  | { act: 'watch' }
  /**
   * R49.2, grid fights only: cover the camera operator next to you (the one with
   * the least HP), for the rest of the turn. Not a brace: every blow meant for
   * them this round lands on you at full damage, suit and brace or not.
   */
  | { act: 'cover' }
  /** R40.3, grid fights only: fire the blaster along a row or a column (`dir` a Facing, 0 to 3); it hits the first thing in its way. */
  | { act: 'shoot'; dir: number }
  /** R8, grid fights only: walk to a tile, then act. Not an action of its own: the same hero acts next. */
  | { act: 'move'; to: number }
  /**
   * R9.3, grid fights only: lift the unit next to you and throw it onto a free
   * tile up to 3 steps from you. `who` is an ally's colour index (0 to 4), or 5
   * and 6 for Greyling squad 1 or 2.
   */
  | { act: 'throw'; who: number; to: number };

/**
 * One input: which hero acts (a colour index), and what they do. The player
 * picks the order: any standing hero who has not acted this round may go next,
 * and the monster acts once they all have.
 */
export type BattleInput = BattleAction & { hero: number };
