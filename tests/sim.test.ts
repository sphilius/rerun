import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { IllegalInput, runReplay, type Replay } from '../src/sim/core';
import { canonicalJson, hashState } from '../src/sim/hash';
import { nextInt, nextU32, seedRng } from '../src/sim/rng';
import { BATTLE_VERSION, OFF_BOARD as FIGHTS, battleRules, legalInputs, type BattleInput } from '../src/sim/battle';

/** The replay checks run on the real battle (the R0 stand-in ruleset is retired, R1.8). */
const duo = battleRules(FIGHTS.duo!);
const replay = (seed: number, inputs: BattleInput[]): Replay<BattleInput> => ({
  rules: duo.id,
  version: BATTLE_VERSION,
  seed,
  inputs,
});
/** The first legal input at every step, for n steps or until the fight ends. Fixed by the rules alone. */
const firstLegal = (seed: number, n = Infinity): BattleInput[] => {
  let state = duo.init(seed);
  const inputs: BattleInput[] = [];
  while (inputs.length < n && !duo.isOver(state)) {
    const input = legalInputs(state)[0]!;
    inputs.push(input);
    state = duo.step(state, input);
  }
  return inputs;
};

describe('rng', () => {
  it('is reproducible from a seed and never mutates its state', () => {
    const a = seedRng(42);
    const copy = [...a];
    const [v1] = nextU32(a);
    const [v2] = nextU32(a);
    expect(v1).toBe(v2);
    expect([...a]).toEqual(copy);
  });

  it('gives different streams for different seeds', () => {
    expect(nextU32(seedRng(1))[0]).not.toBe(nextU32(seedRng(2))[0]);
  });

  it('keeps nextInt in range and roughly uniform', () => {
    let s = seedRng(7);
    const counts = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 6000; i++) {
      let v: number;
      [v, s] = nextInt(s, 6);
      counts[v]! += 1;
    }
    for (const c of counts) expect(c).toBeGreaterThan(850);
    expect(() => nextInt(s, 0)).toThrow(RangeError);
  });
});

describe('hash', () => {
  it('ignores key order', () => {
    expect(hashState({ a: 1, b: [2, 3] })).toBe(hashState({ b: [2, 3], a: 1 }));
    expect(canonicalJson({ b: 1, a: 2 })).toBe('{"a":2,"b":1}');
  });

  it('rejects non-finite numbers', () => {
    expect(() => hashState({ x: Number.NaN })).toThrow(TypeError);
  });
});

describe('replays', () => {
  it('reach the same state, score and hash every time', () => {
    const r = replay(1234, firstLegal(1234));
    const first = runReplay(duo, r);
    for (let i = 0; i < 20; i++) {
      const again = runReplay(duo, r);
      expect(again.hash).toBe(first.hash);
      expect(again.score).toBe(first.score);
    }
  });

  it('match a recorded golden result (update only when the battle rules change on purpose)', () => {
    const result = runReplay(duo, replay(1234, firstLegal(1234, 12)));
    expect({ hash: result.hash, score: result.score, applied: result.applied }).toMatchInlineSnapshot(`
      {
        "applied": 12,
        "hash": "a3ae0fd9",
        "score": 0,
      }
    `);
  });

  it('diverge when the seed changes', () => {
    const a = runReplay(duo, replay(1, firstLegal(1, 4)));
    const b = runReplay(duo, replay(2, firstLegal(1, 4)));
    expect(a.hash).not.toBe(b.hash);
  });

  it('refuse inputs after the fight ends, so padded replays cannot farm ratings', () => {
    const done = firstLegal(9);
    expect(duo.isOver(runReplay(duo, replay(9, done)).state)).toBe(true);
    expect(() => runReplay(duo, replay(9, [...done, { hero: 0, act: 'play' }]))).toThrow(IllegalInput);
  });

  it('refuse replays for other rules or versions', () => {
    expect(() => runReplay(duo, { ...replay(1, []), version: BATTLE_VERSION + 1 })).toThrow(/version/);
    expect(() => runReplay(duo, { ...replay(1, []), rules: 'other' })).toThrow(/battle-duo/);
  });

  it('refuse unknown inputs', () => {
    const bad = replay(1, [{ hero: 0, act: 'dance' } as unknown as BattleInput]);
    expect(() => runReplay(duo, bad)).toThrow(IllegalInput);
  });
});

describe('determinism guard', () => {
  it('src/sim uses no clocks or Math.random', () => {
    const banned = /Math\.random|Date\.now|new Date|performance\.now|setTimeout|setInterval/;
    const walk = (dir: string): string[] =>
      readdirSync(dir).flatMap((name) => {
        const p = join(dir, name);
        return statSync(p).isDirectory() ? walk(p) : [p];
      });
    for (const file of walk('src/sim')) {
      expect(banned.test(readFileSync(file, 'utf8')), `${file} breaks determinism`).toBe(false);
    }
  });
});
