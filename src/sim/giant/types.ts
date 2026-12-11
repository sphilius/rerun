import type { RngState } from '../rng';

/**
 * The giant fight (beats 5 to 8): the Colossus against the grown monster,
 * one input a round. The monster shows where it will strike before you choose,
 * and one building stands in the way. Integer-only, like the battle.
 */
export interface GiantDef {
  /** Lower-case id; the rules id becomes `giant-<id>`. */
  id: string;
  monster: { id: string; name: string; hp: number; hit: readonly [number, number] };
  /** The Colossus's build. In a Garage giant (R5) the fitted parts set it, through `titanFor`. */
  titan: TitanBuild;
  building: { name: string; hp: number };
  /** In 4ths: the chance each round that the monster aims at the building. */
  buildingAimQuarters: number;
  /** The one-use finisher opens when the Colossus is at or below this % of its HP. */
  finisherBelowPct: number;
  finisherDmg: number;
  maxRounds: number;
  /** The ratings-feed dial (R4.4), 0 to 3: adds to the win bonus. Absent is 0. */
  audience?: number;
  /** R5: the Colossus is built in the Garage. The fight's first input fits the parts (a loadout, 0 to 26), and a retake fits them again. */
  garage?: boolean;
  /** R5: the loadout this def was built from by `titanFor`; absent on a def as written. */
  fitted?: number;
  /** R5: the condemned block behind the monster, which the wrecking arm can throw it through. */
  block?: string;
  /** R5: extra flair ratings when the finisher lands the final blow (the studio spotlight). */
  flairBonus?: number;
  /** R10: the forms this fight offers (indices into FORMS), the default first. Absent: the foam prop, no form step. */
  forms?: readonly number[];
  /** R10: the form this def was built with by `titanFor`. */
  form?: number;
  /** R59: the limbs with a pilot when no form is fitted (the foam prop). A form's mechs decide it otherwise. */
  limbs?: readonly Limb[];
  /** R59: the ratings the ground fights before this giant should reach; the gauge band against it sets the earned cards. */
  groundPar?: number;
}

/** R59: the five limbs of the robot, one mech and pilot each. */
export type Limb = 'larm' | 'rarm' | 'legs' | 'torso' | 'wings';
export const LIMBS: readonly Limb[] = ['larm', 'rarm', 'legs', 'torso', 'wings'];
/** The limb each hero colour pilots (0 red to 4 pink): Marco the torso, Ingrid the legs, Dolly the left arm, Leon the right, Keisha the wings. */
export const PILOT_LIMB: readonly Limb[] = ['torso', 'legs', 'larm', 'rarm', 'wings'];

/** R59: where the kaiju's next blow goes. Shown before the player picks a card. */
export type Lane = 'high' | 'low' | 'building';

/** R59: how the timing ring was pressed: 0 sloppy, 1 clean, 2 perfect. */
export type Timing = 0 | 1 | 2;

/**
 * R59, the move economy: what the episode so far gives the robot. Built by the episode from its
 * report card when the giant fight starts (`kitFromReport`), so a replay rebuilds it.
 */
export interface GiantKit {
  /** The ratings gauge band of the ground fights: 0 losing viewers to 3 must-see TV. */
  grade: 0 | 1 | 2 | 3;
  /** Spectrum meter at the start. */
  meter: number;
  /** Robot HP in percent: 10 less a downed hero, never under 80. */
  hpPct: number;
  /** Close-ups: every camera crew kept rolling; the first perfect block pays double. */
  closeups: number;
  /** Crowd Lifts: no Greyling destroyed; the building takes half of one blow nobody covers. */
  lifts: number;
}

/** What the Colossus is made of: the foam prop's numbers by default, its parts' numbers once fitted (R5). */
export interface TitanBuild {
  name: string;
  hp: number;
  punch: readonly [number, number];
  /** A guard takes the blow shifted right by this many bits: 1 is half (the default), 2 a quarter. */
  guardShift?: number;
  /** A guard shoves back a full punch instead of half of one. */
  fullShove?: boolean;
  /** The building is braced: a blow the Colossus does not guard does half to it (scaffold brace). */
  brace?: boolean;
  /** A guard stores the blow it stopped: the next punch is charged (bounce core). */
  guardCharges?: boolean;
  /** A charged punch throws the monster through the condemned block, once a fight. */
  knockThrough?: boolean;
  /** R10, from the form: a charged punch hits this many times as hard (default 2). */
  chargedTimes?: number;
  /** R10: shoulder domes stop this many unguarded blows at the building a fight. */
  domes?: number;
  /** R10: every punch hits twice at three fifths. */
  twin?: boolean;
  /** R10: the monster's blows on the Colossus are a quarter harder. */
  frail?: boolean;
  /** R10: the monster aims at the building this many quarters less often. */
  aloft?: number;
}

/**
 * R59, the timed cards. `punch` is the heavy (Leon), `guard` the block (Marco), `finisher` the Full Spectrum
 * super (Keisha, all five aboard); the rest are new: jab (Dolly), Grove Driver and Volt Flurry (earned),
 * sweep and step (Ingrid), cover the building (Marco), hop (Keisha).
 */
export type GiantAction = 'punch' | 'guard' | 'finisher' | 'jab' | 'driver' | 'flurry' | 'sweep' | 'step' | 'cover' | 'hop';
/** A move in the fight, with how the timing ring was pressed (clean when absent), or (R5) fitting the Garage's parts. */
export type GiantInput = { titan: GiantAction; timing?: Timing } | FitInput;
export interface FitInput {
  titan: 'fit';
  /** The loadout, 0 to 26 (src/sim/garage). */
  loadout: number;
  /** R10: the form (an index into FORMS), in a fight that offers forms. Absent is the fight's default. */
  form?: number;
}

export type GiantEvent =
  /** R59: `card` is the card played (absent: the heavy), `timing` how it was pressed. */
  | { e: 'punch'; dmg: number; charged: boolean; card?: GiantAction; timing?: Timing }
  /** The Colossus steps in front of the blow and shoves back for half a punch. */
  | { e: 'guard'; dmg: number; perfect?: boolean }
  /** R59: the robot steps into the building's lane and takes the blow in full. */
  | { e: 'cover' }
  | { e: 'hop' }
  | { e: 'step'; to: number }
  /** R59: the kaiju's blow is stopped before it lands (a perfect sweep on a low blow, a perfect heavy on a building wind-up). */
  | { e: 'stuffed'; lane: Lane }
  | { e: 'dodged' }
  | { e: 'pushed'; to: number }
  | { e: 'closeup' }
  | { e: 'lift'; held: number }
  | { e: 'meter'; meter: number }
  | { e: 'finisher'; dmg: number }
  | { e: 'giant-hit'; target: 'titan' | 'building'; dmg: number; guarded: boolean; covered?: boolean; lane?: Lane; corner?: boolean }
  | { e: 'building-falls' }
  | { e: 'aim'; target: 'titan' | 'building'; lane?: Lane }
  | { e: 'round'; round: number }
  | { e: 'ratings'; amount: number; why: GiantRatingReason }
  /** R5: the parts are fitted; the Colossus stands up with their HP. */
  | { e: 'fit'; loadout: number; hp: number; form?: number }
  /** R10: the Guardian's shoulder domes stop a blow at the building. */
  | { e: 'domes'; held: number }
  /** R5: the wrecking arm throws the monster through the condemned block. */
  | { e: 'knock-through'; dmg: number; city: number }
  /** R5: the scaffold brace takes half of an unguarded blow on the building. */
  | { e: 'brace'; held: number }
  | { e: 'won' }
  | { e: 'lost'; why: 'titan-down' | 'feed-cut' };

export type GiantRatingReason = 'punch' | 'charged' | 'guard' | 'save' | 'charge' | 'finisher' | 'flair' | 'standing' | 'win' | 'collapse' | 'smash' | 'perfect' | 'closeup';

export interface GiantState {
  giant: string;
  round: number;
  titan: { hp: number; maxHp: number; charged: boolean };
  monster: { hp: number; maxHp: number };
  building: { hp: number; maxHp: number };
  /** Where the monster will strike at the end of this round, shown before the player chooses. */
  aim: 'titan' | 'building';
  /** R59: the lane of that blow: high or low on the robot, or the building. */
  lane: Lane;
  /** R59: beats each limb waits before its next card. */
  cool: Record<Limb, number>;
  /** R59: steps the robot has been pushed back, 0 to 3; at 3 it is cornered against the building. */
  back: number;
  /** R59: the Spectrum meter, 0 to 100. */
  meter: number;
  /** R59: the limb that played the last card (variety fills the meter). */
  last: Limb | null;
  /** R59: what the episode gave the robot (absent: a standalone fight, plain kit). */
  kit?: GiantKit;
  closeups: number;
  lifts: number;
  /** R59: the robot hopped this beat: a low blow misses. */
  air?: boolean;
  finisherUsed: boolean;
  /** R5, a Garage giant only: the fitted loadout, absent until the fit input. Absent keys leave R4 hashes as they were. */
  loadout?: number;
  /** R10: the fitted form, in a fight that offers forms. */
  form?: number;
  /** R10: the domes used so far this fight. */
  domed?: number;
  /** R5: the monster has been thrown through the condemned block (once a fight). */
  knocked?: boolean;
  ratings: number;
  /** City damage this fight: what the monster did to the building. */
  cityDamage: number;
  outcome: 'ongoing' | 'won' | 'lost';
  events: GiantEvent[];
  rng: RngState;
}
