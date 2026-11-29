import { describe, expect, it } from 'vitest';
import { runReplay, type Replay } from '../src/sim/core';
import { stubRules, type StubInput } from '../src/sim/rules/stub';
import { emptySave, loadSave, parseSave, recordRun, writeSave } from '../src/save/save';
import { BadShareCode, decodeShareCode, encodeShareCode, type InputCodec } from '../src/save/shareCode';

const stubCodec: InputCodec<StubInput> = {
  encode: (i) => (i.kind === 'strike' ? 0 : 1),
  decode: (b) => {
    if (b === 0) return { kind: 'strike' };
    if (b === 1) return { kind: 'pose' };
    throw new BadShareCode(`unknown input byte ${b}`);
  },
};

const sample: Replay<StubInput> = {
  rules: 'stub',
  version: 1,
  seed: 0xdeadbeef,
  inputs: [{ kind: 'strike' }, { kind: 'pose' }, { kind: 'strike' }, { kind: 'strike' }],
};

describe('share codes', () => {
  it('round-trip a replay exactly, and the decoded replay scores the same', () => {
    const code = encodeShareCode(sample, stubCodec);
    const back = decodeShareCode(code, stubCodec);
    expect(back).toEqual(sample);
    expect(runReplay(stubRules, back).hash).toBe(runReplay(stubRules, sample).hash);
  });

  it('are short enough for a QR code at episode length', () => {
    const long: Replay<StubInput> = { ...sample, inputs: Array.from({ length: 200 }, () => ({ kind: 'pose' })) };
    const code = encodeShareCode(long, stubCodec);
    expect(code.replace(/-/g, '').length).toBeLessThan(400);
    expect(decodeShareCode(code, stubCodec).inputs).toHaveLength(200);
  });

  it('use only unambiguous characters in groups of four', () => {
    const code = encodeShareCode(sample, stubCodec);
    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{1,4}(-[0-9A-HJKMNP-TV-Z]{1,4})*$/);
  });

  it('forgive lower case, spaces and look-alike letters', () => {
    const code = encodeShareCode(sample, stubCodec);
    const sloppy = code.toLowerCase().replace(/-/g, ' ').replace(/0/g, 'o').replace(/1/g, 'l');
    expect(decodeShareCode(sloppy, stubCodec)).toEqual(sample);
  });

  it('catch a single mistyped character', () => {
    const code = encodeShareCode(sample, stubCodec);
    const chars = code.split('');
    const idx = chars.findIndex((c) => c !== '-');
    chars[idx] = chars[idx] === 'A' ? 'B' : 'A';
    expect(() => decodeShareCode(chars.join(''), stubCodec)).toThrow(BadShareCode);
  });

  it('reject junk', () => {
    expect(() => decodeShareCode('HELLO', stubCodec)).toThrow(BadShareCode);
    expect(() => decodeShareCode('!!!!-!!!!-!!!!', stubCodec)).toThrow(BadShareCode);
  });
});

describe('save', () => {
  it('falls back to an empty save on missing, broken or future data', () => {
    expect(parseSave(null)).toEqual(emptySave());
    expect(parseSave('{not json')).toEqual(emptySave());
    expect(parseSave(JSON.stringify({ v: 99 }))).toEqual(emptySave());
  });

  it('keeps valid fields and drops invalid ones', () => {
    const text = JSON.stringify({
      v: 1,
      settings: { volume: 0.3, skipIntro: 'yes' },
      episodes: { ep1: { bestScore: 120, bestCode: 'ABCD' }, ep2: { bestScore: 'lots' } },
    });
    const save = parseSave(text);
    expect(save.settings).toEqual({ volume: 0.3, skipIntro: false });
    expect(save.episodes).toEqual({ ep1: { bestScore: 120, bestCode: 'ABCD' } });
  });

  it('records only improvements', () => {
    let save = recordRun(emptySave(), 'ep1', 100, 'A');
    save = recordRun(save, 'ep1', 80, 'B');
    expect(save.episodes.ep1).toEqual({ bestScore: 100, bestCode: 'A' });
    save = recordRun(save, 'ep1', 150, 'C');
    expect(save.episodes.ep1).toEqual({ bestScore: 150, bestCode: 'C' });
  });

  it('survives storage that throws or is missing', () => {
    const throwing = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(loadSave(throwing)).toEqual(emptySave());
    expect(writeSave(emptySave(), throwing)).toBe(false);
    expect(loadSave(undefined)).toEqual(emptySave());
    expect(writeSave(emptySave(), undefined)).toBe(false);
  });

  it('round-trips through storage', () => {
    const store = new Map<string, string>();
    const storage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    const save = recordRun(emptySave(), 'ep1', 42, 'CODE');
    expect(writeSave(save, storage)).toBe(true);
    expect(loadSave(storage)).toEqual(save);
  });
});
