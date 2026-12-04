import { describe, expect, it } from 'vitest';
import { OFF_BOARD as FIGHTS, RECAP, battleRules, laughTrack, roundsToGimmick, type BattleInput, type BattleState, type FightDef } from '../src/sim/battle';

/** R4.2: monster gimmicks as data. Gargolem: every third round "Previously on..." and the suits come off. */
const recapDef: FightDef = { ...FIGHTS.trio!, id: 'recap-test', monster: { ...laughTrack(500), id: 'recap', name: 'Gargolem', hit: [1, 1], attacks: 1, gimmick: 'recap' } };
const rules = battleRules(recapDef);

const round = (s: BattleState, acts: BattleInput[]): BattleState => acts.reduce((x, i) => rules.step(x, i), s);
const playAll = (s: BattleState) => round(s, [0, 1, 2].map((hero) => ({ hero, act: 'play' }) as BattleInput));

describe('Gargolem (R4.2)', () => {
  it('counts down to every fourth round', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9].map((r) => roundsToGimmick(recapDef, r))).toEqual([4, 3, 2, 1, 4, 3, 2, 1, 4]);
    expect(roundsToGimmick(FIGHTS.pilot!, 3)).toBeNull();
  });

  it('takes every suit off at the end of round 4, and not before, handing back meter for each', () => {
    let s = rules.init(4);
    s = round(s, [{ hero: 0, act: 'morph' }, { hero: 1, act: 'play' }, { hero: 2, act: 'play' }]);
    expect(s.heroes[0]!.morphed).toBe(true);
    s = playAll(s);
    s = playAll(s);
    expect(s.heroes[0]!.morphed).toBe(true);
    expect(s.events.some((e) => e.e === 'recap')).toBe(false);
    s.meter = 0;
    s = playAll(s);
    expect(s.round).toBe(5);
    expect(s.events).toContainEqual({ e: 'recap', unsuited: 1, mixes: 0, poses: 3, dull: false });
    // 8 for Marco's pose, 20 each for two plays, the recap's refund for one suit, then the new round's 10.
    expect(s.meter).toBe(8 + 20 + 20 + RECAP.meterPerSuit + 10);
    expect(s.heroes.every((h) => !h.morphed)).toBe(true);
  });

  it('pays for each different mix used since the last recap', () => {
    let s = rules.init(9);
    s.meter = 100;
    for (const h of s.heroes) h.morphed = true;
    s = round(s, [{ hero: 0, act: 'mix', partner: 1 }, { hero: 2, act: 'play' }]);
    s = round(s, [{ hero: 1, act: 'mix', partner: 2 }, { hero: 0, act: 'play' }]);
    s = round(s, [{ hero: 0, act: 'play' }, { hero: 1, act: 'play' }, { hero: 2, act: 'play' }]);
    const before = s.ratings;
    s = round(s, [{ hero: 0, act: 'strike' }, { hero: 1, act: 'strike' }, { hero: 2, act: 'strike' }]);
    const recap = s.events.find((e) => e.e === 'recap');
    expect(recap).toMatchObject({ e: 'recap', unsuited: 3, mixes: 2 });
    const poses = recap?.e === 'recap' ? recap.poses : 0;
    expect(s.events).toContainEqual({ e: 'ratings', points: 2 * RECAP.perMix + poses * RECAP.perPose, why: 'recap' });
    expect(s.ratings - before).toBeGreaterThanOrEqual(2 * RECAP.perMix);
    expect(s.recapReel).toEqual([]);
  });

  it('a dull recap (fewer than three mixes and poses) costs ratings, never below 0', () => {
    let s = rules.init(6);
    s.ratings = 50;
    for (let k = 0; k < 4; k++) s = round(s, [0, 1, 2].map((hero) => ({ hero, act: 'strike' }) as BattleInput));
    const recap = s.events.find((e) => e.e === 'recap');
    expect(recap).toMatchObject({ mixes: 0, poses: 0, dull: true });
    expect(s.events).toContainEqual({ e: 'ratings', points: -RECAP.dullCost, why: 'recap' });
    let t = rules.init(6);
    for (let k = 0; k < 4; k++) t = round(t, [0, 1, 2].map((hero) => ({ hero, act: 'distract' }) as BattleInput));
    expect(t.ratings).toBeGreaterThanOrEqual(0);
  });

  it('leaves a fight without the gimmick exactly as it was (no recapReel field)', () => {
    expect('recapReel' in battleRules(FIGHTS.pilot!).init(1)).toBe(false);
  });
});

/** R4.3: Inklash retunes the suits every third round: a new colour each, no two alike, so the mixes change. */
describe('Inklash (R4.3)', () => {
  const quad: FightDef = {
    ...FIGHTS.trio!,
    id: 'static-test',
    heroes: ['red', 'blue', 'yellow', 'green'],
    monster: { ...laughTrack(900), id: 'static', name: 'Inklash', hit: [1, 1], attacks: 1, gimmick: 'static' },
  };
  const r = battleRules(quad);
  const playRound = (s: BattleState) => [0, 1, 2, 3].reduce((x, hero) => r.step(x, { hero, act: 'play' }), s);

  it('retunes at the end of rounds 3 and 6 only', () => {
    let s = r.init(11);
    const at: number[] = [];
    for (let k = 0; k < 7; k++) {
      s = playRound(s);
      if (s.events.some((e) => e.e === 'retune')) at.push(s.round - 1);
    }
    expect(at).toEqual([3, 6]);
  });

  it('gives each hero a distinct suit, and keeps the field off a hero back in their own colour', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let s = r.init(seed);
      for (let k = 0; k < 3; k++) s = playRound(s);
      const ev = s.events.find((e) => e.e === 'retune');
      expect(ev).toBeDefined();
      if (ev?.e !== 'retune') continue;
      expect(new Set(ev.suits).size).toBe(4);
      s.heroes.forEach((h, i) => {
        expect(ev.heroes[i]).toBe(i);
        if (ev.suits[i] === i) expect('suit' in h).toBe(false);
        else expect(h.suit).toBe(ev.suits[i]);
      });
    }
  });

  it('changes which mixes a pair makes, over enough seeds', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      let s = r.init(seed);
      for (let k = 0; k < 3; k++) s = playRound(s);
      for (const h of s.heroes) h.morphed = true;
      const m = battleRules(quad).step(s, { hero: 0, act: 'mix', partner: 1 }).events.find((e) => e.e === 'mix');
      if (m?.e === 'mix') seen.add(m.mix);
    }
    expect(seen.size).toBeGreaterThanOrEqual(6);
  });

  it('replays the same retune from the same seed', () => {
    const run = () => [0, 1, 2].reduce((s) => playRound(s), r.init(77)).heroes.map((h) => h.suit ?? -1);
    expect(run()).toEqual(run());
  });
});
