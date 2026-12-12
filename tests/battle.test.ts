import { describe, expect, it } from 'vitest';
import { IllegalInput, runReplay } from '../src/sim/core';
import { nextInt, seedRng } from '../src/sim/rng';
import {
  OFF_BOARD as FIGHTS,
  TUNING,
  battleRules,
  laughTrack,
  legalInputs,
  type BattleInput,
  type BattleState,
  type FightDef,
  colourIndex,
  readyHeroes,
  type BattleAction,
} from '../src/sim/battle';

/** Acts with the first ready hero in colour order, the way the R1.1 tests were written before you could pick the order. */
const first =
  (rules: { step(s: BattleState, i: BattleInput): BattleState }) =>
  (s: BattleState, a: BattleAction): BattleState =>
    rules.step(s, { hero: colourIndex(readyHeroes(s)[0]!), ...a } as BattleInput);

const duo = battleRules(FIGHTS.duo!);
const full = battleRules(FIGHTS.full!);
const fight = (over: Partial<FightDef>): FightDef => ({ ...FIGHTS.duo!, ...over });
const run = (rules: typeof duo, state: BattleState, actions: BattleAction[]): BattleState =>
  actions.reduce((s, a) => first(rules)(s, a), state);
const actorColour = (s: BattleState) => readyHeroes(s)[0]?.colour;

/** Plays random legal inputs to the end, so every reachable state is exercised. */
function randomPlay(rules: typeof duo, seed: number): { state: BattleState; inputs: BattleInput[] } {
  let state = rules.init(seed);
  let pick = seedRng(seed ^ 0x5eed);
  const inputs: BattleInput[] = [];
  while (!rules.isOver(state)) {
    const legal = legalInputs(state);
    let k: number;
    [k, pick] = nextInt(pick, legal.length);
    inputs.push(legal[k]!);
    state = first(rules)(state, legal[k]!);
  }
  return { state, inputs };
}

describe('battle setup', () => {
  it('starts every hero in the roster unmorphed, at full HP, with the starting meter', () => {
    const s = full.init(1);
    expect(s.heroes.map((h) => h.colour)).toEqual(['red', 'blue', 'yellow', 'green', 'pink']);
    expect(s.heroes.every((h) => !h.morphed && h.hp === TUNING.heroHp)).toBe(true);
    expect(s.meter).toBe(TUNING.meterStart);
    expect(duo.init(1).heroes.map((h) => h.colour)).toEqual(['red', 'blue']);
  });

  it('names each fight in its rules id, so a share code says which fight it is', () => {
    expect(duo.id).toBe('battle-duo');
    expect(full.id).toBe('battle-full');
  });
});

describe('turns', () => {
  it('runs heroes in colour order, then the monster, then a new round with more meter', () => {
    let s = duo.init(3);
    expect(actorColour(s)).toBe('red');
    s = first(duo)(s, { act: 'play' });
    expect(actorColour(s)).toBe('blue');
    s = first(duo)(s, { act: 'distract' });
    expect(s.round).toBe(2);
    expect(actorColour(s)).toBe('red');
    expect(s.events.some((e) => e.e === 'monster-hit')).toBe(true);
    expect(s.meter).toBe(TUNING.meterStart + TUNING.playMeterUnmorphed + TUNING.meterPerRound);
  });

  it('skips downed heroes', () => {
    const s = duo.init(3);
    s.heroes[0]!.down = true;
    s.heroes[0]!.hp = 0;
    expect(actorColour(s)).toBe('blue');
  });
});

describe('the morph meter', () => {
  it('lets a hero morph only when the shared meter can pay, and charges it', () => {
    let s = duo.init(1);
    s.meter = TUNING.morphCost - 1;
    expect(legalInputs(s).some((i) => i.act === 'morph')).toBe(false);
    expect(() => first(duo)(s, { act: 'morph' })).toThrow(IllegalInput);
    s = first(duo)(s, { act: 'play' });
    const before = s.meter;
    s = first(duo)(s, { act: 'morph' });
    expect(s.heroes[1]!.morphed).toBe(true);
    expect(s.meter).toBe(before - TUNING.morphCost + TUNING.meterPerRound);
  });

  it('makes morphed strikes hit harder', () => {
    const hits = (morphed: boolean) => {
      const out: number[] = [];
      for (let seed = 0; seed < 60; seed++) {
        const s = duo.init(seed);
        s.heroes[0]!.morphed = morphed;
        const e = first(duo)(s, { act: 'strike' }).events[0]!;
        if (e.e === 'strike') out.push(e.dmg);
      }
      return out;
    };
    const weak = hits(false);
    const strong = hits(true);
    expect(Math.max(...weak)).toBeLessThanOrEqual(TUNING.strikeUnmorphed[1]);
    expect(Math.min(...weak)).toBeGreaterThanOrEqual(TUNING.strikeUnmorphed[0]);
    expect(Math.min(...strong)).toBeGreaterThanOrEqual(TUNING.strikeMorphed[0]);
    expect(Math.max(...strong)).toBeLessThanOrEqual(TUNING.strikeMorphed[1]);
  });

  it('caps the meter', () => {
    let s = duo.init(1);
    s.meter = TUNING.meterMax - 1;
    s = first(duo)(s, { act: 'play' });
    expect(s.meter).toBe(TUNING.meterMax);
  });
});

describe('unmorphed actions', () => {
  it('distract draws the monster onto that hero for half damage', () => {
    for (let seed = 0; seed < 30; seed++) {
      let s = duo.init(seed);
      s = run(duo, s, [{ act: 'strike' }, { act: 'distract' }]);
      const hit = s.events.find((e) => e.e === 'monster-hit');
      expect(hit && hit.e === 'monster-hit' && hit.target).toBe(1);
      expect(hit && hit.e === 'monster-hit' && hit.dmg).toBeLessThanOrEqual(laughTrack(1).hit[1] >> 1);
    }
  });

  it('heal mends a hurt teammate and is not offered for someone at full HP', () => {
    let s = duo.init(2);
    expect(legalInputs(s).some((i) => i.act === 'heal')).toBe(false);
    s.heroes[1]!.hp = 12;
    expect(legalInputs(s)).toContainEqual({ hero: 0, act: 'heal', target: 1 });
    expect(legalInputs(s)).toContainEqual({ hero: 1, act: 'heal', target: 1 });
    expect(() => first(duo)(s, { act: 'heal', target: 0 })).toThrow(IllegalInput);
    s = first(duo)(s, { act: 'heal', target: 1 });
    expect(s.heroes[1]!.hp).toBe(12 + TUNING.heal);
  });
});

describe('damage and the end of a fight', () => {
  it('breaks a morphed hero suit instead of downing them', () => {
    const rules = battleRules(fight({ monster: { ...laughTrack(500), hit: [99, 99] } }));
    let s = rules.init(1);
    s.heroes.forEach((h) => (h.morphed = true));
    s = run(rules, s, [{ act: 'strike' }, { act: 'strike' }]);
    const broken = s.heroes.find((h) => h.hp === TUNING.suitBreakHp);
    expect(broken?.morphed).toBe(false);
    expect(broken?.down).toBe(false);
    expect(s.events.some((e) => e.e === 'suit-break')).toBe(true);
  });

  it('downs an unmorphed hero at 0 HP and loses when everyone is down', () => {
    const rules = battleRules(fight({ monster: { ...laughTrack(500), hit: [99, 99] } }));
    let s = rules.init(1);
    s.heroes[0]!.down = true;
    s.heroes[0]!.hp = 0;
    s = first(rules)(s, { act: 'strike' });
    expect(s.outcome).toBe('lost');
    expect(s.events).toContainEqual({ e: 'lost', why: 'wiped' });
    expect(rules.isOver(s)).toBe(true);
  });

  it('cuts the feed after the last round', () => {
    const rules = battleRules(fight({ maxRounds: 2, monster: { ...laughTrack(500), hit: [1, 1] } }));
    const s = run(rules, rules.init(1), Array.from({ length: 4 }, () => ({ act: 'distract' }) as BattleAction));
    expect(s.outcome).toBe('lost');
    expect(s.events).toContainEqual({ e: 'lost', why: 'feed-cut' });
  });

  it('wins the moment the monster reaches 0, before it can act', () => {
    const rules = battleRules(fight({ monster: laughTrack(1) }));
    const s = first(rules)(rules.init(1), { act: 'strike' });
    expect(s.outcome).toBe('won');
    expect(s.monster.hp).toBe(0);
    expect(s.events.some((e) => e.e === 'monster-hit')).toBe(false);
  });

  it('refuses every input once the fight is over', () => {
    const rules = battleRules(fight({ monster: laughTrack(1) }));
    const s = first(rules)(rules.init(1), { act: 'strike' });
    expect(legalInputs(s)).toEqual([]);
    expect(() => rules.step(s, { hero: 1, act: 'strike' })).toThrow(IllegalInput);
  });
});

describe('the player picks who acts', () => {
  it('lets any standing hero who has not acted go next, in any order', () => {
    let s = full.init(1);
    expect(new Set(legalInputs(s).map((i) => i.hero))).toEqual(new Set([0, 1, 2, 3, 4]));
    s = full.step(s, { hero: 4, act: 'play' });
    s = full.step(s, { hero: 2, act: 'morph' });
    expect(readyHeroes(s).map((h) => h.colour)).toEqual(['red', 'blue', 'green']);
    expect(legalInputs(s).some((i) => i.hero === 4 || i.hero === 2)).toBe(false);
    expect(() => full.step(s, { hero: 4, act: 'strike' })).toThrow(IllegalInput);
  });

  it('ends the round, and the monster acts, only once every standing hero has acted', () => {
    let s = duo.init(3);
    s = duo.step(s, { hero: 1, act: 'play' });
    expect(s.round).toBe(1);
    expect(s.events.some((e) => e.e === 'monster-hit')).toBe(false);
    s = duo.step(s, { hero: 0, act: 'play' });
    expect(s.round).toBe(2);
    expect(s.events.some((e) => e.e === 'monster-hit')).toBe(true);
    expect(readyHeroes(s)).toHaveLength(2);
  });

  it('refuses a hero who is down, absent or out of range', () => {
    const s = duo.init(1);
    s.heroes[0]!.down = true;
    s.heroes[0]!.hp = 0;
    for (const hero of [0, 2, 4, 7, -1]) expect(() => duo.step(s, { hero, act: 'strike' })).toThrow(IllegalInput);
    expect(duo.step(s, { hero: 1, act: 'strike' }).round).toBe(2);
  });

  it('lets morph order decide the mixes: morph late and the pair waits a round', () => {
    let s = duo.init(1);
    s.meter = 80;
    s = duo.step(s, { hero: 0, act: 'morph' });
    expect(legalInputs(s).some((i) => i.act === 'mix')).toBe(false);
    s = duo.step(s, { hero: 1, act: 'morph' });
    expect(legalInputs(s)).toContainEqual({ hero: 0, act: 'mix', partner: 1 });
    expect(legalInputs(s)).toContainEqual({ hero: 1, act: 'mix', partner: 0 });
  });
});

describe('battle replays', () => {
  it('refuse malformed inputs', () => {
    const s = duo.init(1);
    for (const bad of [{ act: 'dance' }, { act: 'strike', target: 1 }, { act: 'heal' }, {}, null]) {
      expect(() => first(duo)(s, bad as unknown as BattleInput)).toThrow(IllegalInput);
    }
  });

  it('never let a legal input throw, and always end within the round cap', () => {
    for (const rules of Object.values(FIGHTS).map(battleRules)) {
      for (let seed = 0; seed < 100; seed++) {
        const { state } = randomPlay(rules, seed);
        expect(state.outcome).not.toBe('ongoing');
        expect(state.round).toBeLessThanOrEqual(FIGHTS[state.fight]!.maxRounds);
      }
    }
  });

  it('reach the same state from the same seed and inputs', () => {
    const { state, inputs } = randomPlay(full, 77);
    const r = runReplay(full, { rules: full.id, version: full.version, seed: 77, inputs });
    expect(r.state).toEqual(state);
    expect(runReplay(full, { rules: full.id, version: full.version, seed: 77, inputs }).hash).toBe(r.hash);
  });

  it('never mutate the state they are given', () => {
    const s = duo.init(5);
    const copy = JSON.stringify(s);
    first(duo)(s, { act: 'strike' });
    first(duo)(s, { act: 'play' });
    expect(JSON.stringify(s)).toBe(copy);
  });
});

describe('mid-fight arrivals', () => {
  const pilot = battleRules(FIGHTS.pilot!);

  it('start the Pilot with Red and Pink, and bring Blue in at the start of the set round (R50: all five, three join on rounds 2 to 4)', () => {
    let s = pilot.init(4);
    expect(s.heroes.map((h) => h.colour)).toEqual(['red', 'pink']);
    while (s.round < FIGHTS.pilot!.arrivals!.blue! && !pilot.isOver(s)) s = first(pilot)(s, { act: 'distract' });
    expect(s.heroes.map((h) => h.colour)).toEqual(['red', 'blue', 'pink']);
    expect(s.events).toContainEqual({ e: 'arrive', hero: 1 });
    const blue = s.heroes[1]!;
    expect(blue.hp).toBe(TUNING.heroHp);
    expect(blue.morphed).toBe(false);
  });

  it('keep colour order when a hero joins ahead of others', () => {
    const rules = battleRules(fight({ heroes: ['red', 'blue', 'yellow'], arrivals: { blue: 2 } }));
    let s = rules.init(1);
    expect(s.heroes.map((h) => h.colour)).toEqual(['red', 'yellow']);
    s = first(rules)(first(rules)(s, { act: 'play' }), { act: 'play' });
    expect(s.heroes.map((h) => h.colour)).toEqual(['red', 'blue', 'yellow']);
    expect(actorColour(s)).toBe('red');
  });

  it('replay the same with an arrival in the middle', () => {
    const { state, inputs } = randomPlay(pilot, 12);
    const r = runReplay(pilot, { rules: pilot.id, version: pilot.version, seed: 12, inputs });
    expect(r.state).toEqual(state);
  });
});
