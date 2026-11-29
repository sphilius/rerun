/**
 * Every battle number in one place. All placeholders, tuned by the bot playtests
 * (npm run bots). Integers only: the simulation never uses floating point.
 * Changing any value that alters an existing replay means bumping BATTLE_VERSION.
 */
export const BATTLE_VERSION = 1;

export const TUNING = {
  heroHp: 30,
  meterMax: 100,
  meterStart: 20,
  meterPerRound: 10,
  morphCost: 40,
  /** Inclusive damage ranges of a strike. */
  strikeUnmorphed: [2, 4] as const,
  strikeMorphed: [7, 10] as const,
  playMeterUnmorphed: 20,
  playMeterMorphed: 8,
  heal: 10,
  /** A morphed hero knocked to 0 loses the suit and is left with this much HP. */
  suitBreakHp: 5,
} as const;

/**
 * Ratings: style and risk pay, a safe efficient win earns little. The fight's
 * score is its ratings, and only a win scores.
 */
export const RATINGS = {
  strike: 1,
  morph: 3,
  /** Play to the cameras while unmorphed. */
  play: 4,
  /** Play to the cameras while morphed: a pose. */
  pose: 6,
  distract: 2,
  heal: 1,
  /** An action by a hero at or below this share of their HP (in quarters) earns half again. */
  riskQuarters: 1,
  /** Winning after the team fell below this percentage of its total HP. */
  comebackBelowPct: 40,
  comeback: 30,
  win: 10,
} as const;

/** The Laugh Track's gimmick: a round worth fewer than this many ratings per hero present makes the audience laugh, and it heals. */
export const LAUGH = {
  ratingsPerHero: 4,
  healPct: 10,
} as const;
