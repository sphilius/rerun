import { LAUGH, RATINGS } from './tuning';
import type { BattleState, HeroState, RatingReason } from './types';

export function addRatings(s: BattleState, points: number, why: RatingReason): void {
  if (points <= 0) return;
  s.ratings += points;
  s.roundRatings += points;
  s.events.push({ e: 'ratings', points, why });
}

/**
 * Rates one hero's action, with the risk bonus when they act hurt, and on the
 * board (R8.7) when they act standing in the monster's shown aim: the cameras
 * love a hero who holds their ground (not one stuck in wax).
 */
export function rateAction(s: BattleState, hero: HeroState, base: number): void {
  addRatings(s, base, 'action');
  if (hero.hp * 4 <= hero.maxHp * RATINGS.riskQuarters) addRatings(s, base >> 1, 'risk');
  // Stuck in Solvent's wax is not holding your ground (R8.12).
  if (hero.tile !== undefined && !s.wax?.includes(hero.tile) && s.monster.aims?.some((a) => a.includes(hero.tile!))) addRatings(s, base >> 1, 'risk');
}

/** Called after the monster acts: arms the comeback bonus when the team is low. */
export function watchComeback(s: BattleState): void {
  const hp = s.heroes.reduce((n, h) => n + h.hp, 0);
  const max = s.heroes.reduce((n, h) => n + h.maxHp, 0);
  if (hp * 100 < max * RATINGS.comebackBelowPct) s.comeback = true;
}

/** Solvent's gimmick, at the end of a round: a dull round makes the audience laugh, and laughter heals it. */
export function laughTrackGimmick(s: BattleState): void {
  if (s.monster.id !== 'laugh-track') return;
  if (s.roundRatings >= LAUGH.ratingsPerHero * s.heroes.length) return;
  const heal = Math.min(Math.floor((s.monster.maxHp * LAUGH.healPct) / 100), s.monster.maxHp - s.monster.hp);
  if (heal <= 0) return;
  s.monster.hp += heal;
  s.events.push({ e: 'laugh', heal });
  // R8.12: on the board the wax that heals it pools where it stands, and stays when it walks on.
  if (s.wax && s.monster.tile !== undefined && !s.wax.includes(s.monster.tile)) {
    s.wax.push(s.monster.tile);
    s.wax.sort((a, b) => a - b);
    s.events.push({ e: 'wax', tiles: [s.monster.tile] });
  }
}

/** Bonuses paid the moment the monster falls. */
export function winBonuses(s: BattleState): void {
  if (s.comeback) addRatings(s, RATINGS.comeback, 'comeback');
  addRatings(s, RATINGS.win, 'win');
}

export const battleScore = (s: BattleState): number => (s.outcome === 'won' ? s.ratings : 0);
