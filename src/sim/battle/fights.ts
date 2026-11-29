import type { FightDef, MonsterDef } from './types';

/** The R1 placeholder monster. Its gimmick (healing when the audience laughs) arrives with ratings. */
export const laughTrack = (hp: number): MonsterDef => ({ id: 'laugh-track', name: 'Laugh Track', hp, hit: [5, 9] });

export const FIGHTS: Record<string, FightDef> = {
  duo: { id: 'duo', heroes: ['red', 'blue'], monster: laughTrack(80), maxRounds: 16, audience: 0, parts: [] },
  trio: { id: 'trio', heroes: ['red', 'blue', 'yellow'], monster: laughTrack(120), maxRounds: 14, audience: 0, parts: [] },
  full: {
    id: 'full',
    heroes: ['red', 'blue', 'yellow', 'green', 'pink'],
    monster: laughTrack(200),
    maxRounds: 12,
    audience: 0,
    parts: [],
  },
};
