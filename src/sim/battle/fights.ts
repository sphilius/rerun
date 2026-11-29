import type { FightDef, MonsterDef } from './types';

/** The R1 placeholder monster, the Pilot's: it heals when a dull round makes the audience laugh. */
export const laughTrack = (hp: number, attacks = 1): MonsterDef => ({
  id: 'laugh-track',
  name: 'Laugh Track',
  hp,
  hit: [6, 11],
  attacks,
});

const fight = (
  id: string,
  heroes: FightDef['heroes'],
  monster: MonsterDef,
  maxRounds: number,
  arrivals?: FightDef['arrivals'],
): FightDef => ({
  id,
  heroes,
  ...(arrivals ? { arrivals } : {}),
  monster,
  maxRounds,
  audience: 0,
  parts: [],
});

/** Every fight's round cap for now (owner's answer, a placeholder): after round 10 the feed is cut. */
export const MAX_ROUNDS = 10;

/** The R1 test fights: the Pilot (Red alone, Blue runs in), the pair, the pair plus Yellow, and the whole team. */
export const FIGHTS: Record<string, FightDef> = {
  pilot: fight('pilot', ['red', 'blue'], laughTrack(60, 1), MAX_ROUNDS, { blue: 4 }),
  duo: fight('duo', ['red', 'blue'], laughTrack(75, 1), MAX_ROUNDS),
  trio: fight('trio', ['red', 'blue', 'yellow'], laughTrack(100, 2), MAX_ROUNDS),
  full: fight('full', ['red', 'blue', 'yellow', 'green', 'pink'], laughTrack(185, 3), MAX_ROUNDS),
};
