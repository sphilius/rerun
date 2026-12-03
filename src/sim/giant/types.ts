import type { RngState } from '../rng';

/**
 * The giant fight (beats 5 to 8): the Chroma Colossus against the grown monster,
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

export type GiantAction = 'punch' | 'guard' | 'charge' | 'finisher';
/** A move in the fight, or (R5) fitting the Garage's parts before a Garage giant starts. */
export type GiantInput = { titan: GiantAction } | FitInput;
export interface FitInput {
  titan: 'fit';
  /** The loadout, 0 to 26 (src/sim/garage). */
  loadout: number;
  /** R10: the form (an index into FORMS), in a fight that offers forms. Absent is the fight's default. */
  form?: number;
}

export type GiantEvent =
  | { e: 'punch'; dmg: number; charged: boolean }
  /** The Colossus steps in front of the blow and shoves back for half a punch. */
  | { e: 'guard'; dmg: number }
  | { e: 'charge' }
  | { e: 'finisher'; dmg: number }
  | { e: 'giant-hit'; target: 'titan' | 'building'; dmg: number; guarded: boolean }
  | { e: 'building-falls' }
  | { e: 'aim'; target: 'titan' | 'building' }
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

export type GiantRatingReason = 'punch' | 'charged' | 'guard' | 'save' | 'charge' | 'finisher' | 'flair' | 'standing' | 'win' | 'collapse' | 'smash';

export interface GiantState {
  giant: string;
  round: number;
  titan: { hp: number; maxHp: number; charged: boolean };
  monster: { hp: number; maxHp: number };
  building: { hp: number; maxHp: number };
  /** Where the monster will strike at the end of this round, shown before the player chooses. */
  aim: 'titan' | 'building';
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
