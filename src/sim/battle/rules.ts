import { IllegalInput, type Rules } from '../core';
import { nextInt, seedRng } from '../rng';
import { battleScore, laughTrackGimmick, rateAction, watchComeback, winBonuses } from './ratings';
import { BATTLE_VERSION, RATINGS, TUNING } from './tuning';
import {
  COLOURS,
  type BattleEvent,
  type BattleInput,
  type BattleState,
  type FightDef,
  type HeroState,
} from './types';

/**
 * The turn-based battle. Each round every standing hero acts once, in colour
 * order, then the monster acts. One input is one hero's action, so the state
 * always says whose turn it is. Pure and integer-only.
 */
export function battleRules(fight: FightDef): Rules<BattleState, BattleInput> {
  return {
    id: `battle-${fight.id}`,
    version: BATTLE_VERSION,
    init: (seed) => initBattle(fight, seed),
    step: (state, input) => stepBattle(fight, state, input),
    isOver: (state) => state.outcome !== 'ongoing',
    score: battleScore,
  };
}

export function initBattle(fight: FightDef, seed: number): BattleState {
  return {
    fight: fight.id,
    round: 1,
    meter: TUNING.meterStart,
    ratings: 0,
    roundRatings: 0,
    comeback: false,
    heroes: fight.heroes.map((colour) => ({
      colour,
      hp: TUNING.heroHp,
      maxHp: TUNING.heroHp,
      morphed: false,
      down: false,
      acted: false,
    })),
    monster: { id: fight.monster.id, hp: fight.monster.hp, maxHp: fight.monster.hp, distractedBy: -1 },
    outcome: 'ongoing',
    events: [],
    rng: seedRng(seed),
  };
}

/** Index into `state.heroes` of the hero whose turn it is, or -1 when the fight is over. */
export function currentHero(state: BattleState): number {
  if (state.outcome !== 'ongoing') return -1;
  return state.heroes.findIndex((h) => !h.down && !h.acted);
}

export const colourIndex = (hero: HeroState): number => COLOURS.indexOf(hero.colour);

/** Every input the current hero may make, in a stable order. Bots, the screen and replays share this list. */
export function legalInputs(state: BattleState): BattleInput[] {
  const i = currentHero(state);
  const hero = state.heroes[i];
  if (!hero) return [];
  const out: BattleInput[] = [{ act: 'strike' }];
  if (!hero.morphed && state.meter >= TUNING.morphCost) out.push({ act: 'morph' });
  out.push({ act: 'play' }, { act: 'distract' });
  for (const h of state.heroes) {
    if (!h.down && h.hp < h.maxHp) out.push({ act: 'heal', target: colourIndex(h) });
  }
  return out;
}

export function inputKey(input: BattleInput): string {
  const raw = input as { act?: unknown; target?: unknown; partner?: unknown };
  return `${String(raw.act)}:${String(raw.target ?? raw.partner ?? '')}`;
}

function stepBattle(fight: FightDef, prev: BattleState, input: BattleInput): BattleState {
  if (prev.outcome !== 'ongoing') throw new IllegalInput('the fight is over');
  if (typeof input !== 'object' || input === null) throw new IllegalInput(`input is not an action: ${String(input)}`);
  const key = inputKey(input);
  if (!legalInputs(prev).some((l) => inputKey(l) === key)) {
    throw new IllegalInput(`illegal input ${JSON.stringify(input)} in round ${prev.round}`);
  }
  const s = clone(prev);
  s.events = [];
  const idx = currentHero(s);
  const hero = s.heroes[idx]!;
  const me = colourIndex(hero);

  switch (input.act) {
    case 'strike': {
      const [lo, hi] = hero.morphed ? TUNING.strikeMorphed : TUNING.strikeUnmorphed;
      const dmg = roll(s, lo, hi);
      s.monster.hp = Math.max(0, s.monster.hp - dmg);
      s.events.push({ e: 'strike', hero: me, dmg });
      rateAction(s, hero, RATINGS.strike);
      break;
    }
    case 'morph':
      s.meter -= TUNING.morphCost;
      hero.morphed = true;
      s.events.push({ e: 'morph', hero: me });
      rateAction(s, hero, RATINGS.morph);
      break;
    case 'play': {
      const gain = hero.morphed ? TUNING.playMeterMorphed : TUNING.playMeterUnmorphed;
      s.meter = Math.min(TUNING.meterMax, s.meter + gain);
      s.events.push({ e: 'play', hero: me, meter: gain });
      rateAction(s, hero, hero.morphed ? RATINGS.pose : RATINGS.play);
      break;
    }
    case 'distract':
      s.monster.distractedBy = me;
      s.events.push({ e: 'distract', hero: me });
      rateAction(s, hero, RATINGS.distract);
      break;
    case 'heal': {
      const target = s.heroes.find((h) => colourIndex(h) === input.target)!;
      const amount = Math.min(TUNING.heal, target.maxHp - target.hp);
      target.hp += amount;
      s.events.push({ e: 'heal', hero: me, target: input.target, amount });
      rateAction(s, hero, RATINGS.heal);
      break;
    }
  }
  hero.acted = true;

  if (s.monster.hp <= 0) {
    s.outcome = 'won';
    winBonuses(s);
    s.events.push({ e: 'won' });
    return s;
  }
  if (currentHero(s) < 0) endRound(fight, s);
  return s;
}

/** The monster's turn, then the next round begins (or the fight ends). */
function endRound(fight: FightDef, s: BattleState): void {
  laughTrackGimmick(fight, s);
  monsterAttack(fight, s);
  watchComeback(s);
  if (s.heroes.every((h) => h.down)) {
    s.outcome = 'lost';
    s.events.push({ e: 'lost', why: 'wiped' });
    return;
  }
  if (s.round >= fight.maxRounds) {
    s.outcome = 'lost';
    s.events.push({ e: 'lost', why: 'feed-cut' });
    return;
  }
  s.round += 1;
  s.roundRatings = 0;
  s.meter = Math.min(TUNING.meterMax, s.meter + TUNING.meterPerRound);
  for (const h of s.heroes) h.acted = false;
  s.events.push({ e: 'round', round: s.round, meter: s.meter });
}

function monsterAttack(fight: FightDef, s: BattleState): void {
  const standing = s.heroes.filter((h) => !h.down);
  const distractor = standing.find((h) => colourIndex(h) === s.monster.distractedBy);
  s.monster.distractedBy = -1;
  const target = distractor ?? standing[roll(s, 0, standing.length - 1)]!;
  let dmg = roll(s, fight.monster.hit[0], fight.monster.hit[1]);
  if (distractor) dmg = halve(dmg);
  if (target.morphed) dmg = halve(dmg);
  hurt(s, target, dmg);
}

function hurt(s: BattleState, hero: HeroState, dmg: number): void {
  const c = colourIndex(hero);
  hero.hp -= dmg;
  s.events.push({ e: 'monster-hit', target: c, dmg });
  if (hero.hp > 0) return;
  if (hero.morphed) {
    hero.morphed = false;
    hero.hp = TUNING.suitBreakHp;
    s.events.push({ e: 'suit-break', hero: c });
  } else {
    hero.hp = 0;
    hero.down = true;
    s.events.push({ e: 'down', hero: c });
  }
}

const halve = (n: number): number => Math.max(1, n >> 1);

/** An inclusive integer roll from the state's own generator. */
function roll(s: BattleState, lo: number, hi: number): number {
  const [v, rng] = nextInt(s.rng, hi - lo + 1);
  s.rng = rng;
  return lo + v;
}

function clone(s: BattleState): BattleState {
  return {
    ...s,
    heroes: s.heroes.map((h) => ({ ...h })),
    monster: { ...s.monster },
    events: s.events.map((e) => ({ ...e })) as BattleEvent[],
  };
}
