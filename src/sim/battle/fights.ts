import type { FightDef, MonsterDef } from './types';

/** The R1 placeholder monster, the Pilot's: it heals when a dull round makes the audience laugh. */
export const laughTrack = (hp: number, attacks = 1): MonsterDef => ({
  id: 'laugh-track',
  name: 'Laugh Track',
  hp,
  hit: [6, 11],
  attacks,
});

const fight = (id: string, heroes: FightDef['heroes'], monster: MonsterDef, maxRounds: number): FightDef => ({
  id,
  heroes,
  monster,
  maxRounds,
  audience: 0,
  parts: [],
});

/** The R1 test fights. The Pilot's pair, the pair plus Yellow, and the whole team. */
export const FIGHTS: Record<string, FightDef> = {
  duo: fight('duo', ['red', 'blue'], laughTrack(150, 1), 20),
  trio: fight('trio', ['red', 'blue', 'yellow'], laughTrack(200, 1), 16),
  full: fight('full', ['red', 'blue', 'yellow', 'green', 'pink'], laughTrack(240, 2), 14),
};
