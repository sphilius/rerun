import { nextInt } from '../rng';
import { addRatings } from './ratings';
import { RECAP, STATIC } from './tuning';
import { COLOURS, type BattleState, type FightDef } from './types';

/**
 * The monsters' gimmicks that act between rounds, after the monster's turn
 * (R4.2, R4.3). The Laugh Track's lives in ratings.ts, as in R1.
 */
export function roundEndGimmick(fight: FightDef, s: BattleState): void {
  if (fight.monster.gimmick === 'recap' && s.round % RECAP.every === 0) recap(s);
  if (fight.monster.gimmick === 'static' && s.round % STATIC.every === 0) retune(s);
}

/** Rounds until the gimmick next fires (1 means at the end of this round), or null for a monster without one. */
export function roundsToGimmick(fight: FightDef, round: number): number | null {
  const every = fight.monster.gimmick === 'recap' ? RECAP.every : fight.monster.gimmick === 'static' ? STATIC.every : 0;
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

/** Static retunes the suits: a shuffle of the five colours, one to each hero present, in colour order. */
function retune(s: BattleState): void {
  const pool = COLOURS.map((_, c) => c);
  for (let i = pool.length - 1; i > 0; i--) {
    const [j, rng] = nextInt(s.rng, i + 1);
    s.rng = rng;
    [pool[i], pool[j]] = [pool[j]!, pool[i]!];
  }
  const suits: number[] = [];
  s.heroes.forEach((h, i) => {
    const suit = pool[i]!;
    if (suit === COLOURS.indexOf(h.colour)) delete h.suit;
    else h.suit = suit;
    suits.push(suit);
  });
  s.events.push({ e: 'retune', heroes: s.heroes.map((h) => COLOURS.indexOf(h.colour)), suits });
}
