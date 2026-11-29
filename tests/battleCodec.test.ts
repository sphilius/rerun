import { describe, expect, it } from 'vitest';
import { IllegalInput, runReplay, type Replay } from '../src/sim/core';
import { nextInt, seedRng } from '../src/sim/rng';
import { FIGHTS, battleRules, legalInputs, type BattleInput } from '../src/sim/battle';
import { battleCodec } from '../src/save/battleCodec';
import { BadShareCode, decodeShareCode, encodeShareCode } from '../src/save/shareCode';

const full = battleRules(FIGHTS.full!);

/** A random legal fight, recording every legal input seen on the way. */
function play(seed: number, seen?: BattleInput[]): Replay<BattleInput> {
  let state = full.init(seed);
  let pick = seedRng(seed + 1000);
  const inputs: BattleInput[] = [];
  while (!full.isOver(state)) {
    const legal = legalInputs(state);
    seen?.push(...legal);
    let k: number;
    [k, pick] = nextInt(pick, legal.length);
    inputs.push(legal[k]!);
    state = full.step(state, legal[k]!);
  }
  return { rules: full.id, version: full.version, seed, inputs };
}

describe('battle input codec', () => {
  it('round-trips every input the battle can offer', () => {
    const seen: BattleInput[] = [
      { hero: 0, act: 'finale' },
      { hero: 3, act: 'mix', partner: 4 },
      { hero: 4, act: 'heal', target: 0 },
    ];
    for (let seed = 0; seed < 40; seed++) play(seed, seen);
    for (const input of seen) expect(battleCodec.decode(battleCodec.encode(input))).toEqual(input);
  });

  it('decodes each byte to one well-formed input or refuses it', () => {
    let accepted = 0;
    for (let b = 0; b < 256; b++) {
      let input: BattleInput;
      try {
        input = battleCodec.decode(b);
      } catch (e) {
        expect(e).toBeInstanceOf(BadShareCode);
        continue;
      }
      accepted += 1;
      expect(battleCodec.encode(input)).toBe(b);
    }
    expect(accepted).toBe(5 * 15);
  });

  it('refuses to encode a colour outside the five', () => {
    expect(() => battleCodec.encode({ hero: 0, act: 'mix', partner: 5 })).toThrow();
    expect(() => battleCodec.encode({ hero: 0, act: 'heal', target: -1 })).toThrow();
    expect(() => battleCodec.encode({ hero: 5, act: 'strike' })).toThrow();
  });
});

describe('a real fight through a share code', () => {
  it('replays to the same hash and score', () => {
    for (const seed of [3, 17, 2026]) {
      const replay = play(seed);
      const code = encodeShareCode(replay, battleCodec);
      const back = decodeShareCode(code, battleCodec);
      expect(back).toEqual(replay);
      const a = runReplay(full, replay);
      const b = runReplay(full, back);
      expect(b.hash).toBe(a.hash);
      expect(b.score).toBe(a.score);
      expect(b.over).toBe(true);
    }
  });

  it('fits a QR code even for a full fight that runs to the round cap', () => {
    const longest = Array.from({ length: 40 }, (_, i) => play(i)).sort((x, y) => y.inputs.length - x.inputs.length)[0]!;
    const code = encodeShareCode(longest, battleCodec);
    expect(code.replace(/-/g, '').length).toBeLessThan(400);
  });

  it('refuses a code whose inputs were swapped for illegal ones', () => {
    const replay = play(5);
    const tampered = { ...replay, inputs: [{ hero: 0, act: 'finale' } as BattleInput, ...replay.inputs.slice(1)] };
    const back = decodeShareCode(encodeShareCode(tampered, battleCodec), battleCodec);
    expect(() => runReplay(full, back)).toThrow(IllegalInput);
  });
});
