import type { RngState } from '../rng';

/**
 * The giant fight (beats 5 to 8): the Prism Titan against the grown monster,
 * one input a round. The monster shows where it will strike before you choose,
 * and one building stands in the way. Integer-only, like the battle.
 */
export interface GiantDef {
  /** Lower-case id; the rules id becomes `giant-<id>`. */
  id: string;
  monster: { id: string; name: string; hp: number; hit: readonly [number, number] };
  /** The Titan's build. R5's Garage will set these from its parts. */
  titan: { name: string; hp: number; punch: readonly [number, number] };
  building: { name: string; hp: number };
  /** In 4ths: the chance each round that the monster aims at the building. */
  buildingAimQuarters: number;
  /** The one-use finisher opens when the Titan is at or below this % of its HP. */
  finisherBelowPct: number;
  finisherDmg: number;
  maxRounds: number;
  /** The ratings-feed dial (R4.4), 0 to 3: adds to the win bonus. Absent is 0. */
  audience?: number;
}

export type GiantAction = 'punch' | 'guard' | 'charge' | 'finisher';
export interface GiantInput {
  titan: GiantAction;
}

export type GiantEvent =
  | { e: 'punch'; dmg: number; charged: boolean }
  /** The Titan steps in front of the blow and shoves back for half a punch. */
  | { e: 'guard'; dmg: number }
  | { e: 'charge' }
  | { e: 'finisher'; dmg: number }
  | { e: 'giant-hit'; target: 'titan' | 'building'; dmg: number; guarded: boolean }
  | { e: 'building-falls' }
  | { e: 'aim'; target: 'titan' | 'building' }
  | { e: 'round'; round: number }
  | { e: 'ratings'; amount: number; why: GiantRatingReason }
  | { e: 'won' }
  | { e: 'lost'; why: 'titan-down' | 'feed-cut' };

export type GiantRatingReason = 'punch' | 'charged' | 'guard' | 'save' | 'charge' | 'finisher' | 'flair' | 'standing' | 'win' | 'collapse';

export interface GiantState {
  giant: string;
  round: number;
  titan: { hp: number; maxHp: number; charged: boolean };
  monster: { hp: number; maxHp: number };
  building: { hp: number; maxHp: number };
  /** Where the monster will strike at the end of this round, shown before the player chooses. */
  aim: 'titan' | 'building';
  finisherUsed: boolean;
  ratings: number;
  /** City damage this fight: what the monster did to the building. */
  cityDamage: number;
  outcome: 'ongoing' | 'won' | 'lost';
  events: GiantEvent[];
  rng: RngState;
}
