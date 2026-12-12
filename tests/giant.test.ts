import { describe, expect, it } from 'vitest';
import { IllegalInput, runReplay } from '../src/sim/core';
import { GIANTS, GIANT_RATINGS, finisherOpen, giantInputs, giantRules, kitFromReport, superAt, type GiantDef, type GiantState } from '../src/sim/giant';
import { EPISODES, episodeInputs, episodeRules } from '../src/sim/episode';
import { GIANT_BOTS, giantPlaytest, runGiantBot } from '../src/bots/giantBots';

const base = GIANTS.pilot!;
const FIVE = ['larm', 'rarm', 'legs', 'torso', 'wings'] as const;
const def = (over: Partial<GiantDef> = {}): GiantDef => ({ ...base, ...over });
const acts = (d: GiantDef, s: GiantState) => giantInputs(d, s).map((i) => i.titan);
/** The first seed whose opening blow comes down the given lane. */
const seedFor = (d: GiantDef, lane: GiantState['lane']): number => {
  for (let seed = 1; seed < 200; seed++) if (giantRules(d).init(seed).lane === lane) return seed;
  throw new Error(`no seed opens on ${lane}`);
};
const big = { ...base.monster, hp: 999 };

describe('giant fight rules (R59 timed cards)', () => {
  it('deals the hand from the limbs with a pilot aboard, the gauge band and the cooldowns', () => {
    const rules = giantRules(base);
    let s = rules.init(1);
    expect(acts(base, s)).toEqual(['punch', 'guard', 'driver', 'cover']);
    expect(acts(base, giantRules(base, { grade: 0, meter: 0, hpPct: 100, closeups: 0, lifts: 0 }).init(1))).not.toContain('driver');
    const five = def({ limbs: [...FIVE], monster: big });
    expect(acts(five, giantRules(five, { grade: 2, meter: 0, hpPct: 100, closeups: 0, lifts: 0 }).init(1))).toEqual(['punch', 'guard', 'jab', 'driver', 'flurry', 'sweep', 'cover', 'hop']);
    s = rules.step(s, { titan: 'punch', timing: 1 });
    expect(acts(base, s)).not.toContain('punch');
    expect(acts(base, s)).not.toContain('driver');
    expect(() => rules.step(s, { titan: 'punch' })).toThrow(IllegalInput);
    expect(() => rules.step(s, { titan: 'jab' })).toThrow(IllegalInput);
    expect(() => rules.step(s, { titan: 'guard', timing: 3 as never })).toThrow(IllegalInput);
  });

  it('opens the Full Spectrum super only with a full meter and all five pilots aboard', () => {
    const five = def({ limbs: [...FIVE], monster: big });
    const s = giantRules(five).init(1);
    expect(finisherOpen(five, s)).toBe(false);
    const full: GiantState = { ...s, meter: superAt(five) };
    expect(finisherOpen(five, full)).toBe(true);
    expect(finisherOpen(base, { ...giantRules(base).init(1), meter: 100 })).toBe(false);
    const after = giantRules(five).step(full, { titan: 'finisher' });
    expect(after.monster.hp).toBe(full.monster.hp - five.finisherDmg * 2);
    expect(after.meter).toBe(0);
    expect(finisherOpen(five, { ...after, meter: 100 })).toBe(false);
  });

  it('telegraphs the lane of the next blow before the player chooses, from the seed', () => {
    const rules = giantRules(base);
    const a = rules.init(5);
    expect(rules.init(5).lane).toBe(a.lane);
    expect(a.events).toContainEqual({ e: 'aim', target: a.aim, lane: a.lane });
    expect(a.aim).toBe(a.lane === 'building' ? 'building' : 'titan');
  });

  it('scales a blow by its timing: sloppy 75 %, clean 100 %, perfect 125 %, and a perfect press pays', () => {
    const d = def({ titan: { ...base.titan, punch: [8, 8] }, monster: { ...big, hit: [1, 1] }, buildingAimQuarters: 0 });
    const rules = giantRules(d);
    const s = rules.init(1);
    const hp = s.monster.hp;
    expect(rules.step(s, { titan: 'punch', timing: 0 }).monster.hp).toBe(hp - 6);
    expect(rules.step(s, { titan: 'punch', timing: 1 }).monster.hp).toBe(hp - 8);
    const p = rules.step(s, { titan: 'punch', timing: 2 });
    expect(p.monster.hp).toBe(hp - 10);
    expect(p.events).toContainEqual({ e: 'ratings', amount: GIANT_RATINGS.perfect, why: 'perfect' });
  });

  it('a perfect block parries: no damage, and the next heavy hits twice as hard', () => {
    const d = def({ titan: { ...base.titan, punch: [8, 8] }, monster: { ...big, hit: [10, 10] }, buildingAimQuarters: 0 });
    const rules = giantRules(d);
    const s = rules.init(1);
    const parried = rules.step(s, { titan: 'guard', timing: 2 });
    expect(parried.titan.hp).toBe(s.titan.hp);
    expect(parried.titan.charged).toBe(true);
    expect(parried.events).toContainEqual({ e: 'ratings', amount: GIANT_RATINGS.parry, why: 'guard' });
    const blocked = rules.step(s, { titan: 'guard', timing: 1 });
    expect(blocked.titan.hp).toBe(s.titan.hp - 5);
    const hp = parried.monster.hp;
    expect(rules.step(parried, { titan: 'punch', timing: 1 }).monster.hp).toBe(hp - 16);
  });

  it("covering the building is not blocking: the robot takes the blow in full, a quarter more on a heavy one (owner's rule, 9 Dec)", () => {
    const d = def({ monster: { ...big, hit: [10, 10] }, buildingAimQuarters: 4 });
    const rules = giantRules(d);
    const s = rules.init(1);
    expect(s.lane).toBe('building');
    const covered = rules.step(s, { titan: 'cover', timing: 1 });
    expect(covered.building.hp).toBe(s.building.hp);
    expect(covered.titan.hp).toBe(s.titan.hp - 12);
    expect(covered.events).toContainEqual({ e: 'ratings', amount: GIANT_RATINGS.save, why: 'save' });
    const light = def({ monster: { ...big, hit: [8, 12] }, buildingAimQuarters: 4 });
    const t = giantRules(light).step(giantRules(light).init(1), { titan: 'cover', timing: 1 });
    const took = t.events.find((e) => e.e === 'giant-hit')!;
    expect(took).toMatchObject({ target: 'titan', covered: true });
    const guarded = rules.step(s, { titan: 'guard', timing: 2 });
    expect(guarded.building.hp).toBe(s.building.hp - 10);
    expect(guarded.titan.hp).toBe(s.titan.hp);
  });

  it('a perfect heavy stops a blow at the building, a perfect sweep a low one, and a hop clears a low one', () => {
    const d = def({ limbs: [...FIVE], monster: { ...big, hit: [10, 10] }, buildingAimQuarters: 4 });
    const s = giantRules(d).init(1);
    const stuffed = giantRules(d).step(s, { titan: 'punch', timing: 2 });
    expect(stuffed.building.hp).toBe(s.building.hp);
    expect(stuffed.events).toContainEqual({ e: 'stuffed', lane: 'building' });
    expect(stuffed.titan.charged).toBe(true);
    expect(giantRules(d).step(s, { titan: 'punch', timing: 1 }).building.hp).toBe(s.building.hp - 10);
    const low = def({ limbs: [...FIVE], monster: { ...big, hit: [10, 10] }, buildingAimQuarters: 0 });
    const ls = giantRules(low).init(seedFor(low, 'low'));
    expect(giantRules(low).step(ls, { titan: 'sweep', timing: 2 }).titan.hp).toBe(ls.titan.hp);
    const hopped = giantRules(low).step(ls, { titan: 'hop', timing: 1 });
    expect(hopped.titan.hp).toBe(ls.titan.hp);
    expect(hopped.events).toContainEqual({ e: 'dodged' });
    expect(giantRules(low).step(ls, { titan: 'jab', timing: 1 }).titan.hp).toBe(ls.titan.hp - 10);
  });

  it('an unblocked blow pushes the robot back; cornered, the building shakes too', () => {
    const d = def({ monster: { ...big, hit: [10, 10] }, buildingAimQuarters: 0 });
    const rules = giantRules(d);
    const s = rules.init(1);
    const pushed = rules.step(s, { titan: 'punch', timing: 1 });
    expect(pushed.back).toBe(1);
    expect(pushed.events).toContainEqual({ e: 'pushed', to: 1 });
    const cornered = rules.step({ ...s, back: 3 }, { titan: 'punch', timing: 1 });
    expect(cornered.building.hp).toBe(s.building.hp - 5);
    expect(cornered.events.find((e) => e.e === 'giant-hit' && e.target === 'building')).toMatchObject({ corner: true });
  });

  it('an unguarded building takes the hit, and its fall costs ratings but never below 0', () => {
    const d = def({ monster: { ...big, hit: [10, 10] }, buildingAimQuarters: 4, building: { name: 'b', hp: 10 } });
    const rules = giantRules(d);
    const s = rules.step(rules.init(3), { titan: 'guard', timing: 1 });
    expect(s.building.hp).toBe(0);
    expect(s.cityDamage).toBe(10);
    expect(s.events).toContainEqual({ e: 'building-falls' });
    expect(s.ratings).toBe(0);
    expect(s.aim).toBe('titan');
  });

  it('is lost when the Colossus falls or the feed is cut, and won fights pay for a standing building', () => {
    const fall = def({ monster: { ...big, hit: [999, 999] }, buildingAimQuarters: 0 });
    expect(giantRules(fall).step(giantRules(fall).init(1), { titan: 'punch' }).outcome).toBe('lost');
    const long = def({ monster: { ...big, hit: [1, 1] }, maxRounds: 2, buildingAimQuarters: 0 });
    const r = giantRules(long);
    const end = r.step(r.step(r.init(1), { titan: 'guard' }), { titan: 'guard' });
    expect(end.outcome).toBe('lost');
    expect(end.events).toContainEqual({ e: 'lost', why: 'feed-cut' });
    const easy = def({ monster: { ...base.monster, hp: 1 } });
    const won = giantRules(easy).step(giantRules(easy).init(1), { titan: 'punch' });
    expect(won.outcome).toBe('won');
    expect(won.events).toContainEqual({ e: 'ratings', amount: GIANT_RATINGS.standing, why: 'standing' });
    expect(giantRules(easy).score(won)).toBe(won.ratings);
  });

  it('pays flair when the super lands the final blow', () => {
    const d = def({ limbs: [...FIVE], monster: { ...base.monster, hp: 20 } });
    const s = { ...giantRules(d).init(1), meter: 100 };
    const won = giantRules(d).step(s, { titan: 'finisher' });
    expect(won.outcome).toBe('won');
    expect(won.events).toContainEqual({ e: 'ratings', amount: GIANT_RATINGS.flair, why: 'flair' });
  });

  it('builds the kit from the episode so far: gauge band, meter, HP, close-ups and lifts', () => {
    const d = GIANTS['previously-on']!;
    const par = d.groundPar!;
    const kit = (ratings: number, extra = {}) => kitFromReport(d, { ratings, mixesFound: [], heroesDowned: 0, ...extra });
    expect([kit(0).grade, kit(par * 0.6).grade, kit(par * 0.9).grade, kit(par * 1.2).grade]).toEqual([0, 1, 2, 3]);
    expect(kit(par * 1.2, { mixesFound: ['a', 'b', 'c', 'd'] }).meter).toBe(60);
    expect(kit(0, { heroesDowned: 1 }).hpPct).toBe(90);
    expect(kit(0, { heroesDowned: 5 }).hpPct).toBe(80);
    expect(kit(0, { camerasLost: 1 }).closeups).toBe(0);
    expect(kit(0, { greylings: { lost: [1] } }).lifts).toBe(0);
    expect(kit(0)).toMatchObject({ closeups: 1, lifts: 1 });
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

  // R59: the owner raised the cap from 25 s to 36 s for the timed cards (card, 11 Dec 21:31 UTC).
  it('a style win takes 15 to 36 seconds at the measured pace (plan R2 guessed 45 to 60, beats 5 to 8)', () => {
    expect(r.style!.winMinutes.median).toBeGreaterThanOrEqual(0.25);
    expect(r.style!.winMinutes.median).toBeLessThanOrEqual(0.6);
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

  it('a style win takes 15 to 36 seconds at the measured pace (owner, 11 Dec)', () => {
    expect(r.style!.winMinutes.median).toBeGreaterThanOrEqual(0.25);
    expect(r.style!.winMinutes.median).toBeLessThanOrEqual(0.6);
  });
});
