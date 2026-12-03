import { describe, expect, it } from 'vitest';
import { runReplay } from '../src/sim/core';
import {
  OFF_BOARD as FIGHTS,
  LAUGH,
  RATINGS,
  battleRules,
  laughTrack,
  type BattleInput,
  type FightDef,
  colourIndex,
  readyHeroes,
  type BattleAction,
  type BattleState,
} from '../src/sim/battle';

/** Acts with the first ready hero in colour order, the way the R1.1 tests were written before you could pick the order. */
const first =
  (rules: { step(s: BattleState, i: BattleInput): BattleState }) =>
  (s: BattleState, a: BattleAction): BattleState =>
    rules.step(s, { hero: colourIndex(readyHeroes(s)[0]!), ...a } as BattleInput);

const fight = (over: Partial<FightDef>): FightDef => ({ ...FIGHTS.duo!, ...over });
const quiet = (hp: number) => fight({ monster: { ...laughTrack(hp), hit: [1, 1] } });

describe('ratings', () => {
  it('pay style more than safety: a pose is worth more than a strike', () => {
    const rules = battleRules(quiet(500));
    const s = rules.init(1);
    s.heroes[0]!.morphed = true;
    expect(first(rules)(s, { act: 'strike' }).ratings).toBe(RATINGS.strike);
    expect(first(rules)(s, { act: 'play' }).ratings).toBe(RATINGS.pose);
    expect(first(rules)(rules.init(1), { act: 'play' }).ratings).toBe(RATINGS.play);
  });

  it('pay half again for acting when badly hurt', () => {
    const rules = battleRules(quiet(500));
    const s = rules.init(1);
    s.heroes[0]!.hp = 7;
    const after = first(rules)(s, { act: 'play' });
    expect(after.ratings).toBe(RATINGS.play + (RATINGS.play >> 1));
    expect(after.events).toContainEqual({ e: 'ratings', points: RATINGS.play >> 1, why: 'risk' });
  });

  it('pay a comeback bonus for winning after the team fell low', () => {
    const rules = battleRules(quiet(1));
    const s = rules.init(1);
    s.comeback = true;
    const won = first(rules)(s, { act: 'strike' });
    expect(won.outcome).toBe('won');
    expect(won.ratings).toBe(RATINGS.strike + RATINGS.comeback + RATINGS.win);
    expect(rules.score(won)).toBe(won.ratings);
  });

  it('arm the comeback when the team drops below the line', () => {
    const rules = battleRules(fight({ monster: { ...laughTrack(500), hit: [20, 20] } }));
    const s = rules.init(1);
    s.heroes[0]!.hp = 15;
    s.heroes[1]!.hp = 10;
    expect(s.comeback).toBe(false);
    const after = first(rules)(first(rules)(s, { act: 'play' }), { act: 'play' });
    expect(after.comeback).toBe(true);
  });

  it('score a safe win low: strikes alone earn a point each plus the win bonus', () => {
    const rules = battleRules(quiet(1));
    const won = first(rules)(rules.init(3), { act: 'strike' });
    expect(rules.score(won)).toBe(RATINGS.strike + RATINGS.win);
  });

  it('score a loss 0, whatever it earned', () => {
    const rules = battleRules(fight({ maxRounds: 1, monster: { ...laughTrack(500), hit: [1, 1] } }));
    const lost = first(rules)(first(rules)(rules.init(1), { act: 'play' }), { act: 'play' });
    expect(lost.outcome).toBe('lost');
    expect(lost.ratings).toBeGreaterThan(0);
    expect(rules.score(lost)).toBe(0);
  });

  it('agree with the replay runner', () => {
    const rules = battleRules(quiet(30));
    let s = rules.init(9);
    const used: BattleInput[] = [];
    while (!rules.isOver(s)) {
      const i: BattleInput = { hero: colourIndex(readyHeroes(s)[0]!), act: 'strike' };
      s = rules.step(s, i);
      used.push(i);
    }
    const r = runReplay(rules, { rules: rules.id, version: rules.version, seed: 9, inputs: used });
    expect(r.score).toBe(rules.score(s));
    expect(r.score).toBeGreaterThan(0);
  });
});

describe('Solvent', () => {
  it('heals when a round is dull', () => {
    const rules = battleRules(quiet(100));
    let s = rules.init(1);
    s.monster.hp = 50;
    s = first(rules)(first(rules)(s, { act: 'strike' }), { act: 'strike' });
    const laugh = s.events.find((e) => e.e === 'laugh');
    expect(laugh).toEqual({ e: 'laugh', heal: (100 * LAUGH.healPct) / 100 });
  });

  it('stays quiet when the round entertains', () => {
    const rules = battleRules(quiet(100));
    let s = rules.init(1);
    s.monster.hp = 50;
    s = first(rules)(first(rules)(s, { act: 'play' }), { act: 'play' });
    expect(s.events.some((e) => e.e === 'laugh')).toBe(false);
    expect(s.monster.hp).toBe(50);
  });

  it('never heals past full', () => {
    const rules = battleRules(quiet(100));
    let s = rules.init(1);
    s.monster.hp = 98;
    s = first(rules)(first(rules)(s, { act: 'distract' }), { act: 'distract' });
    expect(s.monster.hp).toBe(100);
  });
});
