/** Bumped whenever a change would alter the outcome of an existing giant-fight replay. */
export const GIANT_VERSION = 1;

/** Ratings in the giant fight. Placeholders for the bots to tune. */
export const GIANT_RATINGS = {
  punch: 2,
  charged: 6,
  charge: 3,
  /** Guarding when the monster aims at the building: the save, live on air. */
  save: 8,
  /** Guarding when it aims at the Colossus: a sensible block, dull television. */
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
