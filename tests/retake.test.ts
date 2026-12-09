import { describe, expect, it } from 'vitest';
import { EPISODES, canRetake, episodeInputs, episodeRules, isRetake, type EpisodeInput, type EpisodeState } from '../src/sim/episode';
import { episodeCodec, RETAKE_BYTE } from '../src/save/episodeCodec';
import { decodeShareCode, encodeShareCode } from '../src/save/shareCode';
import { runReplay } from '../src/sim/core';

/** R43, the Retake (owner OK, 9 Dec): once an episode, reshoot the round from its start. */
const ep = EPISODES.pilot!;
const rules = episodeRules(ep);
const battleMove = (s: EpisodeState): EpisodeInput => episodeInputs(ep, s).find((i) => !isRetake(i) && 'act' in i)!;

describe('the Retake (R43)', () => {
  it('is not offered until something has happened this round', () => {
    const s = rules.init(5);
    expect(canRetake(s)).toBe(false);
    expect(episodeInputs(ep, s).some(isRetake)).toBe(false);
    expect(() => rules.step(s, { retake: true })).toThrow();
  });

  it('puts the fight back as the round began, once an episode', () => {
    const start = rules.init(5);
    let s = rules.step(start, battleMove(start));
    expect(canRetake(s)).toBe(true);
    s = rules.step(s, { retake: true });
    expect({ ...s.battle!, events: [] }).toEqual({ ...start.battle!, events: [] });
    expect(s.retaken).toBe(true);
    s = rules.step(s, battleMove(s));
    expect(canRetake(s)).toBe(false);
    expect(() => rules.step(s, { retake: true })).toThrow();
  });

  it('replays the same moves the same way after a Retake (same dice)', () => {
    const start = rules.init(11);
    const a: EpisodeInput[] = [];
    let s = start;
    for (let k = 0; k < 3; k++) {
      const i = battleMove(s);
      const n = rules.step(s, i);
      if (!canRetake(n)) break;
      a.push(i);
      s = n;
    }
    expect(a.length).toBeGreaterThan(0);
    let t = rules.step(s, { retake: true });
    for (const i of a) t = rules.step(t, i);
    expect(t.battle).toEqual(s.battle);
  });

  it('travels in a share code as its own byte and replays', () => {
    const start = rules.init(7);
    const first = battleMove(start);
    let s = rules.step(start, first);
    s = rules.step(s, { retake: true });
    const inputs = [first, { retake: true } as EpisodeInput, battleMove(s)];
    expect(episodeCodec.encode({ retake: true })).toBe(RETAKE_BYTE);
    const code = encodeShareCode({ rules: rules.id, version: rules.version, seed: 7, inputs }, episodeCodec);
    const back = decodeShareCode(code, episodeCodec);
    expect(back.inputs).toEqual(inputs);
    const run = runReplay(rules, back);
    expect(run.state.retaken).toBe(true);
  });
});
