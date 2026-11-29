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
