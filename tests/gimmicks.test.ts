import { describe, expect, it } from 'vitest';
import { FIGHTS, RECAP, battleRules, laughTrack, roundsToGimmick, type BattleInput, type BattleState, type FightDef } from '../src/sim/battle';

/** R4.2: monster gimmicks as data. The Recap: every third round "Previously on..." and the suits come off. */
const recapDef: FightDef = { ...FIGHTS.trio!, id: 'recap-test', monster: { ...laughTrack(500), id: 'recap', name: 'The Recap', hit: [1, 1], attacks: 1, gimmick: 'recap' } };
const rules = battleRules(recapDef);

const round = (s: BattleState, acts: BattleInput[]): BattleState => acts.reduce((x, i) => rules.step(x, i), s);
const playAll = (s: BattleState) => round(s, [0, 1, 2].map((hero) => ({ hero, act: 'play' }) as BattleInput));

describe('The Recap (R4.2)', () => {
  it('counts down to every third round', () => {
    expect([1, 2, 3, 4, 5, 6, 7].map((r) => roundsToGimmick(recapDef, r))).toEqual([3, 2, 1, 3, 2, 1, 3]);
    expect(roundsToGimmick(FIGHTS.pilot!, 3)).toBeNull();
  });

  it('takes every suit off at the end of round 3, and not before', () => {
    let s = rules.init(4);
    s = round(s, [{ hero: 0, act: 'morph' }, { hero: 1, act: 'play' }, { hero: 2, act: 'play' }]);
    expect(s.heroes[0]!.morphed).toBe(true);
    s = playAll(s);
    expect(s.heroes[0]!.morphed).toBe(true);
    expect(s.events.some((e) => e.e === 'recap')).toBe(false);
    s = playAll(s);
    expect(s.round).toBe(4);
    expect(s.events).toContainEqual({ e: 'recap', unsuited: 1, newMixes: 0 });
    expect(s.heroes.every((h) => !h.morphed)).toBe(true);
  });

  it('pays for each mix first seen since the last recap', () => {
    let s = rules.init(9);
    s.meter = 100;
    for (const h of s.heroes) h.morphed = true;
    s = round(s, [{ hero: 0, act: 'mix', partner: 1 }, { hero: 2, act: 'play' }]);
    s = round(s, [{ hero: 1, act: 'mix', partner: 2 }, { hero: 0, act: 'play' }]);
    const before = s.ratings;
    s = round(s, [{ hero: 0, act: 'strike' }, { hero: 1, act: 'strike' }, { hero: 2, act: 'strike' }]);
    const recap = s.events.find((e) => e.e === 'recap');
    expect(recap).toEqual({ e: 'recap', unsuited: 3, newMixes: 2 });
    expect(s.events).toContainEqual({ e: 'ratings', points: 2 * RECAP.perNewMix, why: 'recap' });
    expect(s.ratings - before).toBeGreaterThanOrEqual(2 * RECAP.perNewMix);
    expect(s.recapShown).toBe(2);
  });

  it('leaves a fight without the gimmick exactly as it was (no recapShown field)', () => {
    expect('recapShown' in battleRules(FIGHTS.pilot!).init(1)).toBe(false);
  });
});
