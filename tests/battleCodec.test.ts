import { describe, expect, it } from 'vitest';
import { IllegalInput, runReplay, type Replay } from '../src/sim/core';
import { nextInt, seedRng } from '../src/sim/rng';
import { FIGHTS, battleRules, legalInputs, type BattleInput } from '../src/sim/battle';
import { MOVE_BASE, SHOOT_BASE, battleCodec } from '../src/save/battleCodec';
import { BadShareCode, decodeShareCode, encodeShareCode } from '../src/save/shareCode';

const full = battleRules(FIGHTS.full!);

/** Encodes an input and decodes its bytes again. */
function roundTrip(input: BattleInput): BattleInput {
  const enc = battleCodec.encode(input);
  const bytes = Array.isArray(enc) ? enc : [enc];
  let k = 1;
  return battleCodec.decode(bytes[0]!, () => bytes[k++]!);
}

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
    for (const input of seen) expect(roundTrip(input)).toEqual(input);
  });

  it('decodes each byte to one well-formed input or refuses it', () => {
    let accepted = 0;
    for (let b = 0; b < 256; b++) {
      let input: BattleInput;
      try {
        input = battleCodec.decode(b, () => 7);
      } catch (e) {
        expect(e).toBeInstanceOf(BadShareCode);
        continue;
      }
      accepted += 1;
      const enc = battleCodec.encode(input);
      expect(Array.isArray(enc) ? enc[0] : enc).toBe(b);
    }
    // R40: 21 one-byte actions a hero; moves and throws take 7 as their second byte; a shot refuses direction 7.
    // R49: one-Greyling targets left the one-byte codes (1 and 2 refused), crew heal (21) and cover (22) joined them,
    // and a Greyling strike (0xd0+hero) and Greyling throw (0xd5+hero) take the Greyling's index as a second byte.
    expect(accepted).toBe(5 * 21 + 5 + 5 + 5 + 5);
    expect(battleCodec.decode(SHOOT_BASE + 2, () => 3)).toEqual({ hero: 2, act: 'shoot', dir: 3 });
    expect(() => battleCodec.decode(SHOOT_BASE, () => 4)).toThrow(BadShareCode);
    expect(() => battleCodec.decode(MOVE_BASE, () => 36)).toThrow(BadShareCode);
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

describe('codec 3: the board', () => {
  const gridFull = { ...FIGHTS.full!, id: 'grid-codec', set: 'stage4', squads: [1, 2] };
  const rules = battleRules(gridFull);

  function playGrid(seed: number, seen?: BattleInput[]): Replay<BattleInput> {
    let state = rules.init(seed);
    let pick = seedRng(seed + 77);
    const inputs: BattleInput[] = [];
    while (!rules.isOver(state)) {
      const legal = legalInputs(state, gridFull);
      seen?.push(...legal);
      let k: number;
      [k, pick] = nextInt(pick, legal.length);
      inputs.push(legal[k]!);
      state = rules.step(state, legal[k]!);
    }
    return { rules: rules.id, version: rules.version, seed, inputs };
  }

  it('round-trips moves, guards and strikes on squads', () => {
    const seen: BattleInput[] = [];
    for (let seed = 0; seed < 10; seed++) playGrid(seed, seen);
    expect(seen.some((i) => i.act === 'move')).toBe(true);
    expect(seen.some((i) => i.act === 'guard')).toBe(true);
    expect(seen.some((i) => i.act === 'strike' && i.target)).toBe(true);
    for (const input of seen) expect(roundTrip(input)).toEqual(input);
  });

  it('replays a board fight through a share code to the same hash and score', () => {
    for (const seed of [4, 21]) {
      const replay = playGrid(seed);
      const back = decodeShareCode(encodeShareCode(replay, battleCodec), battleCodec);
      expect(back).toEqual(replay);
      expect(runReplay(rules, back).hash).toBe(runReplay(rules, replay).hash);
    }
  });

  it('refuses a code from before the grid battle with a plain message', () => {
    expect(() => decodeShareCode(formatOne(), battleCodec)).toThrow(/older version/);
  });
});

/** A minimal valid format 1 code (no inputs), as the R1 to R7 builds wrote them. */
function formatOne(): string {
  const bytes = [1, 1, 'x'.charCodeAt(0), 1, 0, 0, 0, 1, 0];
  let crc = 0xffff;
  for (const b of bytes) {
    crc ^= b << 8;
    for (let k = 0; k < 8; k++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  bytes.push(crc >>> 8, crc & 255);
  const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  let bits = 0;
  let value = 0;
  let out = '';
  for (const b of bytes) {
    value = (value << 8) | b;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}
