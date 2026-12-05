import { describe, expect, it } from 'vitest';
import { IllegalInput, runReplay } from '../src/sim/core';
import { GIANTS, GIANT_RATINGS, finisherOpen, giantInputs, giantRules, type GiantDef, type GiantState } from '../src/sim/giant';
import { EPISODES, episodeInputs, episodeRules } from '../src/sim/episode';
import { GIANT_BOTS, giantPlaytest, runGiantBot } from '../src/bots/giantBots';

const base = GIANTS.pilot!;
const def = (over: Partial<GiantDef> = {}): GiantDef => ({ ...base, ...over });
const acts = (d: GiantDef, s: GiantState) => giantInputs(d, s).map((i) => i.titan);

describe('giant fight rules', () => {
  it('offer punch, guard and charge, never charge twice, and the finisher only when the Colossus is low', () => {
    const d = def({ monster: { ...base.monster, hp: 999 } });
    const rules = giantRules(d);
    let s = rules.init(1);
    expect(acts(d, s)).toEqual(['punch', 'guard', 'charge']);
    s = rules.step(s, { titan: 'charge' });
    expect(acts(d, s)).not.toContain('charge');
    expect(() => rules.step(s, { titan: 'charge' })).toThrow(IllegalInput);
    expect(() => rules.step(s, { titan: 'finisher' })).toThrow(IllegalInput);
    const low: GiantState = { ...s, titan: { ...s.titan, hp: (s.titan.maxHp * d.finisherBelowPct) / 100 } };
    expect(finisherOpen(d, low)).toBe(true);
    const after = rules.step(low, { titan: 'finisher' });
    expect(after.monster.hp).toBe(low.monster.hp - d.finisherDmg);
    expect(finisherOpen(d, after)).toBe(false);
  });

  it('show where the monster will strike before the player chooses, from the seed', () => {
    const rules = giantRules(base);
    const a = rules.init(5);
    expect(['titan', 'building']).toContain(a.aim);
    expect(rules.init(5).aim).toBe(a.aim);
    expect(a.events).toContainEqual({ e: 'aim', target: a.aim });
  });

  it('a charged punch hits twice as hard and pays more', () => {
    const d = def({ titan: { ...base.titan, punch: [9, 9] }, monster: { ...base.monster, hp: 999 } });
    const rules = giantRules(d);
    let s = rules.init(1);
    s = rules.step(s, { titan: 'punch' });
    expect(s.monster.hp).toBe(999 - 9);
    s = rules.step(rules.step(s, { titan: 'charge' }), { titan: 'punch' });
    expect(s.monster.hp).toBe(999 - 27);
    expect(s.events).toContainEqual({ e: 'ratings', amount: GIANT_RATINGS.charged, why: 'charged' });
  });

  it('guarding saves the building when it is aimed at, and the Colossus takes half', () => {
    const d = def({ monster: { ...base.monster, hp: 999, hit: [10, 10] }, buildingAimQuarters: 4 });
    const s = giantRules(d).init(3);
    expect(s.aim).toBe('building');
    const g = giantRules(d).step(s, { titan: 'guard' });
    expect(g.building.hp).toBe(d.building.hp);
    expect(g.titan.hp).toBe(d.titan.hp - 5);
    expect(g.events).toContainEqual({ e: 'ratings', amount: GIANT_RATINGS.save, why: 'save' });
  });

  it('an unguarded building takes the hit, and its fall costs ratings but never below 0', () => {
    const d = def({ monster: { ...base.monster, hp: 999, hit: [10, 10] }, buildingAimQuarters: 4, building: { name: 'b', hp: 10 } });
    const rules = giantRules(d);
    const s = rules.step(rules.init(3), { titan: 'charge' });
    expect(s.building.hp).toBe(0);
    expect(s.cityDamage).toBe(10);
    expect(s.events).toContainEqual({ e: 'building-falls' });
    expect(s.ratings).toBe(0);
    expect(s.aim).toBe('titan');
  });

  it('is lost when the Colossus falls or the feed is cut, and won fights pay for a standing building', () => {
    const fall = def({ monster: { ...base.monster, hp: 999, hit: [99, 99] }, buildingAimQuarters: 0 });
    expect(giantRules(fall).step(giantRules(fall).init(1), { titan: 'punch' }).outcome).toBe('lost');
    const long = def({ monster: { ...base.monster, hp: 999, hit: [1, 1] }, maxRounds: 2 });
    const r = giantRules(long);
    const end = r.step(r.step(r.init(1), { titan: 'punch' }), { titan: 'punch' });
    expect(end.outcome).toBe('lost');
    expect(end.events).toContainEqual({ e: 'lost', why: 'feed-cut' });
    const easy = def({ monster: { ...base.monster, hp: 1 } });
    const won = giantRules(easy).step(giantRules(easy).init(1), { titan: 'punch' });
    expect(won.outcome).toBe('won');
    expect(won.events).toContainEqual({ e: 'ratings', amount: GIANT_RATINGS.standing, why: 'standing' });
    expect(giantRules(easy).score(won)).toBe(won.ratings);
  });

  it('pays flair when the finisher lands the final blow', () => {
    const d = def({ monster: { ...base.monster, hp: 20 } });
    const rules = giantRules(d);
    const s = rules.init(1);
    const low: GiantState = { ...s, titan: { ...s.titan, hp: 1 } };
    const won = rules.step(low, { titan: 'finisher' });
    expect(won.outcome).toBe('won');
    expect(won.events).toContainEqual({ e: 'ratings', amount: GIANT_RATINGS.flair, why: 'flair' });
  });

  it('refuses malformed input and anything after the end', () => {
    const rules = giantRules(base);
    expect(() => rules.step(rules.init(1), null as never)).toThrow(IllegalInput);
    expect(() => rules.step(rules.init(1), { titan: 'dance' } as never)).toThrow(IllegalInput);
    const run = runGiantBot(base, GIANT_BOTS[1]!, 1);
    const end = runReplay(rules, { rules: rules.id, version: rules.version, seed: 1, inputs: run.inputs });
    expect(end.over).toBe(true);
    expect(() => rules.step(end.state, { titan: 'punch' })).toThrow(IllegalInput);
  });

  it('replays the same from the same seed and inputs', () => {
    const rules = giantRules(base);
    const run = runGiantBot(base, GIANT_BOTS[2]!, 7);
    const replay = { rules: rules.id, version: rules.version, seed: 7, inputs: run.inputs };
    expect(runReplay(rules, replay).hash).toBe(runReplay(rules, replay).hash);
    expect(runReplay(rules, replay).score).toBe(run.score);
  });
});

describe('the giant fight inside an episode', () => {
  it('follows the Pilot main fight and takes only Colossus inputs there', () => {
    const ep = EPISODES.pilot!;
    expect(ep.phases.map((p) => p.kind)).toEqual(['battle', 'battle', 'giant']);
    const rules = episodeRules(ep);
    const s = { ...rules.init(1), phase: 2 };
    const at = { ...s, battle: null, giant: giantRules(GIANTS.pilot!).init(1) };
    expect(episodeInputs(ep, at).every((i) => 'titan' in i)).toBe(true);
    expect(() => rules.step(at, { hero: 0, act: 'strike' })).toThrow(IllegalInput);
  });
});

/** Budgets, checked by bots on every verify. Never loosen one to get green; retune instead. */
describe('giant fight budgets (Pilot)', () => {
  const r = Object.fromEntries(GIANT_BOTS.map((b) => [b.name, giantPlaytest(base, b, 300)]));

  it('style wins at least 90 % and safe play at least 80 %', () => {
    expect(r.style!.winRate).toBeGreaterThanOrEqual(0.9);
    expect(r.greedy!.winRate).toBeGreaterThanOrEqual(0.8);
  });

  it('random play wins at most 75 %, and scores far less', () => {
    expect(r.random!.winRate).toBeLessThanOrEqual(0.75);
    expect(r.random!.score.median * 2).toBeLessThanOrEqual(r.style!.score.median);
  });

  it('the building is a real choice: style saves it at least 90 %, play that ignores it loses it at least 20 %', () => {
    expect(r.style!.standingRate).toBeGreaterThanOrEqual(0.9);
    expect(r.greedy!.standingRate).toBeLessThanOrEqual(0.8);
  });

  it('style scores at least 2 times what safe play scores (medians)', () => {
    expect(r.style!.score.median).toBeGreaterThanOrEqual(2 * r.greedy!.score.median);
  });

  it('a style win takes 15 to 25 seconds at the measured pace (plan R2 guessed 45 to 60, beats 5 to 8)', () => {
    expect(r.style!.winMinutes.median).toBeGreaterThanOrEqual(0.25);
    expect(r.style!.winMinutes.median).toBeLessThanOrEqual(0.42);
  });
});

/** R4: every later giant fight meets the Pilot's giant budgets. */
describe.each(Object.keys(GIANTS).filter((id) => id !== 'pilot'))('giant fight budgets: %s', (id) => {
  const r = Object.fromEntries(GIANT_BOTS.map((b) => [b.name, giantPlaytest(GIANTS[id]!, b, 300)]));

  it('style wins at least 90 % and safe play at least 80 %', () => {
    expect(r.style!.winRate).toBeGreaterThanOrEqual(0.9);
    expect(r.greedy!.winRate).toBeGreaterThanOrEqual(0.8);
  });

  it('random play wins at most 75 %, and scores far less', () => {
    expect(r.random!.winRate).toBeLessThanOrEqual(0.75);
    expect(r.random!.score.median * 2).toBeLessThanOrEqual(r.style!.score.median);
  });

  it('the building is a real choice: style saves it at least 90 %, play that ignores it loses it at least 20 %', () => {
    expect(r.style!.standingRate).toBeGreaterThanOrEqual(0.9);
    expect(r.greedy!.standingRate).toBeLessThanOrEqual(0.8);
  });

  it('style scores at least 2 times what safe play scores (medians)', () => {
    expect(r.style!.score.median).toBeGreaterThanOrEqual(2 * r.greedy!.score.median);
  });

  it('a style win takes 15 to 25 seconds at the measured pace', () => {
    expect(r.style!.winMinutes.median).toBeGreaterThanOrEqual(0.25);
    expect(r.style!.winMinutes.median).toBeLessThanOrEqual(0.42);
  });
});
