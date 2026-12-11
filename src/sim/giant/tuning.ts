import type { GiantAction, Limb } from './types';

/** Bumped whenever a change would alter the outcome of an existing giant-fight replay. R59: the timed cards. */
export const GIANT_VERSION = 3;

/** Ratings in the giant fight. Placeholders for the bots to tune. */
export const GIANT_RATINGS = {
  punch: 2,
  charged: 6,
  charge: 3,
  /** R59: the earned cards and the light ones. */
  driver: 4,
  jab: 1,
  flurry: 3,
  sweep: 2,
  /** R59: a card pressed at the heart of the timing ring. */
  perfect: 3,
  /** R59: a perfect block: the parry, the best block on television. */
  parry: 6,
  dodge: 2,
  /** Covering the building, taking the blow in full: the save, live on air. */
  save: 10,
  /** A block that keeps the robot standing: sensible, dull television. */
  guard: 1,
  finisher: 20,
  /** The finisher lands the final blow. */
  flair: 30,
  /** The building is still standing when the monster falls. */
  standing: 15,
  win: 10,
  /** Lost when the building falls on camera. Ratings never drop below 0. */
  collapse: 15,
  /** R5: the wrecking arm throws the monster through the condemned block, on camera. */
  smash: 12,
} as const;

/** R5: what the wrecking arm's knock-through does on top of the charged punch. The block is condemned and empty: city damage, not a lost building. */
export const KNOCK_THROUGH = { dmg: 12, city: 10 } as const;

/** R59: each card's limb, the beats its limb rests after it, and the gauge band that earns it (absent: always in the hand). */
export const CARDS: Readonly<Record<GiantAction, { limb: Limb; cool: number; grade?: number }>> = {
  punch: { limb: 'rarm', cool: 1 },
  driver: { limb: 'rarm', cool: 2, grade: 1 },
  jab: { limb: 'larm', cool: 0 },
  flurry: { limb: 'larm', cool: 1, grade: 2 },
  sweep: { limb: 'legs', cool: 1 },
  step: { limb: 'legs', cool: 1 },
  guard: { limb: 'torso', cool: 0 },
  cover: { limb: 'torso', cool: 1 },
  hop: { limb: 'wings', cool: 1 },
  finisher: { limb: 'wings', cool: 0 },
};

/** R59: what the studio spotlight adds to every perfect press: the best-lit moment on the show. */
export const SPOTLIGHT_PERFECT = 2;

/** R59: what the bounce core adds to a charged heavy: the blow comes back off the bouncy castle, and the crowd loves it. */
export const BOUNCE_RATING = 4;

/** R59: damage by timing, in percent: sloppy, clean, perfect. */
export const TIMING_PCT = [75, 100, 125] as const;

/** R59: Spectrum meter gains. */
export const METER_GAIN = { hit: 6, heavy: 9, perfect: 8, varied: 4, parry: 15, cover: 20, closeup: 20 } as const;

/** R59: the robot's HP as a percentage of its parts' (the fight runs longer and covering costs HP). */
export const TITAN_HP_PCT = 175;
/** R59: the kaiju's and the building's HP as a percentage of the giant's numbers. */
export const MONSTER_HP_PCT = 140;
export const BUILDING_HP_PCT = 100;
