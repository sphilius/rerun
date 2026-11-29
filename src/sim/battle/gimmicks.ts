import { addRatings } from './ratings';
import { RECAP } from './tuning';
import { type BattleState, type FightDef } from './types';

/**
 * The monsters' gimmicks that act between rounds, after the monster's turn
 * (R4.2). The Laugh Track's lives in ratings.ts, as in R1.
 */
export function roundEndGimmick(fight: FightDef, s: BattleState): void {
  if (fight.monster.gimmick === 'recap' && s.round % RECAP.every === 0) recap(s);
}

/** Rounds until the gimmick next fires (1 means at the end of this round), or null for a monster without one. */
export function roundsToGimmick(fight: FightDef, round: number): number | null {
  const every = fight.monster.gimmick === 'recap' ? RECAP.every : 0;
  if (!every) return null;
  return every - ((round - 1) % every);
}

/** "Previously on Prism Squad!": every suit comes off, and the recap pays for the new mixes it shows. */
function recap(s: BattleState): void {
  const shown = s.recapShown ?? 0;
  const fresh = s.mixesUsed.length - shown;
  s.recapShown = s.mixesUsed.length;
  let unsuited = 0;
  for (const h of s.heroes) {
    if (h.morphed && !h.down) {
      h.morphed = false;
      unsuited += 1;
    }
  }
  s.events.push({ e: 'recap', unsuited, newMixes: fresh });
  addRatings(s, fresh * RECAP.perNewMix, 'recap');
}
