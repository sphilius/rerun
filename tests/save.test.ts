import { describe, expect, it } from 'vitest';
import { runReplay, type Replay } from '../src/sim/core';
import { BATTLE_VERSION, FIGHTS, battleRules, type BattleInput } from '../src/sim/battle';
import { battleCodec } from '../src/save/battleCodec';
import { emptySave, loadSave, parseSave, recordRun, writeSave } from '../src/save/save';
import { BadShareCode, decodeShareCode, encodeShareCode } from '../src/save/shareCode';

/** The share-code checks run on the real battle and its codec (the R0 stand-in ruleset is retired, R1.8). */
const duo = battleRules(FIGHTS.duo!);
const sample: Replay<BattleInput> = {
  rules: duo.id,
  version: BATTLE_VERSION,
  seed: 0xdeadbeef,
  // R40: two actions a hero; the sample also carries a blaster shot and overwatch (two-byte and new one-byte inputs).
  inputs: [
    { hero: 0, act: 'play' },
    { hero: 0, act: 'play' },
    { hero: 1, act: 'play' },
    { hero: 1, act: 'play' },
    { hero: 0, act: 'morph' },
    { hero: 0, act: 'shoot', dir: 0 },
    { hero: 1, act: 'morph' },
    { hero: 1, act: 'watch' },
    { hero: 0, act: 'mix', partner: 1 },
  ],
};

describe('share codes', () => {
  it('round-trip a replay exactly, and the decoded replay scores the same', () => {
    const code = encodeShareCode(sample, battleCodec);
    const back = decodeShareCode(code, battleCodec);
    expect(back).toEqual(sample);
    expect(runReplay(duo, back).hash).toBe(runReplay(duo, sample).hash);
    expect(runReplay(duo, back).applied).toBe(sample.inputs.length);
  });

  it('are short enough for a QR code at episode length', () => {
    const long: Replay<BattleInput> = { ...sample, inputs: Array.from({ length: 200 }, () => ({ hero: 1, act: 'play' })) };
    const code = encodeShareCode(long, battleCodec);
    expect(code.replace(/-/g, '').length).toBeLessThan(400);
    expect(decodeShareCode(code, battleCodec).inputs).toHaveLength(200);
  });

  it('use only unambiguous characters in groups of four', () => {
    const code = encodeShareCode(sample, battleCodec);
    expect(code).toMatch(/^[0-9A-HJKMNP-TV-Z]{1,4}(-[0-9A-HJKMNP-TV-Z]{1,4})*$/);
  });

  it('forgive lower case, spaces and look-alike letters', () => {
    const code = encodeShareCode(sample, battleCodec);
    const sloppy = code.toLowerCase().replace(/-/g, ' ').replace(/0/g, 'o').replace(/1/g, 'l');
    expect(decodeShareCode(sloppy, battleCodec)).toEqual(sample);
  });

  it('catch a single mistyped character', () => {
    const code = encodeShareCode(sample, battleCodec);
    const chars = code.split('');
    const idx = chars.findIndex((c) => c !== '-');
    chars[idx] = chars[idx] === 'A' ? 'B' : 'A';
    expect(() => decodeShareCode(chars.join(''), battleCodec)).toThrow(BadShareCode);
  });

  it('reject junk', () => {
    expect(() => decodeShareCode('HELLO', battleCodec)).toThrow(BadShareCode);
    expect(() => decodeShareCode('!!!!-!!!!-!!!!', battleCodec)).toThrow(BadShareCode);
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
    expect(save.settings).toEqual({ volume: 0.3, music: 0.5, voice: 1, sfx: 0.8, muted: false, musicMuted: false, voiceMuted: false, sfxMuted: false, skipIntro: false, autoplay: true, speed: 1, textSize: 'normal', timings: true, stopMotion: false, tips: true, tipsSeen: [], reducedMotion: false, logView: 'compact', friendlyFire: true });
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

describe('the finale\'s endings in the save (R6)', async () => {
  const { emptySave, noteEnding, parseSave, recordRun } = await import('../src/save/save');
  it('keeps the best run\'s ending and every ending seen, and reads them back', () => {
    let s = recordRun(emptySave(), 'series-finale', 600, 'A');
    s = noteEnding(s, 'series-finale', 'record', true);
    expect(s.episodes['series-finale']).toMatchObject({ ending: 'record', endings: ['record'] });
    s = recordRun(s, 'series-finale', 500, 'B');
    s = noteEnding(s, 'series-finale', 'end', false);
    expect(s.episodes['series-finale']).toMatchObject({ bestScore: 600, ending: 'record', endings: ['record', 'end'] });
    s = noteEnding(s, 'series-finale', 'end', false);
    expect(s.episodes['series-finale']!.endings).toEqual(['record', 'end']);
    expect(parseSave(JSON.stringify(s)).episodes['series-finale']).toMatchObject({ ending: 'record', endings: ['record', 'end'] });
    expect(noteEnding(emptySave(), 'series-finale', 'end', true)).toEqual(emptySave());
  });

  it('drops endings it does not know', () => {
    const raw = { v: 2, settings: {}, episodes: { 'series-finale': { bestScore: 1, bestCode: 'X', ending: 'maybe', endings: ['end', 'nope', 'end'] } } };
    const rec = parseSave(JSON.stringify(raw)).episodes['series-finale']!;
    expect(rec.ending).toBeUndefined();
    expect(rec.endings).toEqual(['end']);
  });
});
