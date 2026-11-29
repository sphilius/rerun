import { describe, expect, it } from 'vitest';
import { freshStart, progressOf, resumeFrom } from '../src/app/resume';
import { EPISODE_BOTS, chooseEpisodeInput } from '../src/bots/episodeBots';
import { emptySave, parseSave, setInProgress } from '../src/save/save';
import { hashState } from '../src/sim/hash';
import { seedRng } from '../src/sim/rng';
import { EPISODES, episodeRules, type EpisodeInput, type EpisodeState } from '../src/sim/episode';
import { PILOT } from '../src/story';

const ep = EPISODES.pilot!;
const rules = episodeRules(ep);

/** The style bot plays n inputs of the Pilot from a seed. */
function playSome(seed: number, n: number): { state: EpisodeState; inputs: EpisodeInput[] } {
  let state = rules.init(seed);
  let rng = seedRng(seed);
  const inputs: EpisodeInput[] = [];
  while (inputs.length < n && !rules.isOver(state)) {
    let input: EpisodeInput;
    [input, rng] = chooseEpisodeInput(ep, state, EPISODE_BOTS[2]!, rng);
    inputs.push(input);
    state = rules.step(state, input);
  }
  return { state, inputs };
}

describe('continue watching', () => {
  it('a fresh start is the episode at its first step', () => {
    const s = freshStart(ep, 7);
    expect(s).toMatchObject({ seed: 7, inputs: [], step: 0, resumed: false });
    expect(hashState(s.state)).toBe(hashState(rules.init(7)));
  });

  it.each([1, 5, 12, 20])('resumes after %i inputs on exactly the state it left', (n) => {
    const { state, inputs } = playSome(1234, n);
    const back = resumeFrom(ep, PILOT, progressOf(ep, 1234, inputs, 6));
    expect(back).not.toBeNull();
    expect(back!.resumed).toBe(true);
    expect(back!.step).toBe(6);
    expect(back!.inputs).toEqual(inputs);
    expect(hashState(back!.state)).toBe(hashState(state));
  });

  it('refuses a save for another episode, a step the script lacks, a broken code or a finished run', () => {
    const { inputs } = playSome(99, 8);
    const ip = progressOf(ep, 99, inputs, 3);
    expect(resumeFrom(ep, PILOT, { ...ip, episode: 'cliffhanger' })).toBeNull();
    expect(resumeFrom(ep, PILOT, { ...ip, step: PILOT.order.length })).toBeNull();
    expect(resumeFrom(ep, PILOT, { ...ip, code: 'NOT-A-CODE' })).toBeNull();
    const done = playSome(99, 10_000);
    expect(rules.isOver(done.state)).toBe(true);
    expect(resumeFrom(ep, PILOT, progressOf(ep, 99, done.inputs, 3))).toBeNull();
  });
});

describe('save format 2', () => {
  it('keeps an episode in progress through a write and read', () => {
    const ip = progressOf(ep, 5, playSome(5, 4).inputs, 2);
    const save = setInProgress(emptySave(), ip);
    expect(parseSave(JSON.stringify(save)).inProgress).toEqual(ip);
    expect(parseSave(JSON.stringify(setInProgress(save, null))).inProgress).toBeNull();
  });

  it('reads a version 1 save with its settings and records, and nothing in progress', () => {
    const v1 = JSON.stringify({ v: 1, settings: { volume: 0.5, skipIntro: true }, episodes: { pilot: { bestScore: 190, bestCode: 'C' } } });
    const save = parseSave(v1);
    expect(save.v).toBe(2);
    expect(save.settings).toMatchObject({ volume: 0.5, skipIntro: true });
    expect(save.episodes.pilot).toEqual({ bestScore: 190, bestCode: 'C' });
    expect(save.inProgress).toBeNull();
  });

  it('drops a malformed episode in progress', () => {
    for (const bad of [{ episode: 'pilot', code: 'X', step: -1 }, { episode: 'pilot', code: 3, step: 1 }, { episode: 'pilot', code: 'X', step: 1.5 }]) {
      expect(parseSave(JSON.stringify({ v: 2, settings: {}, episodes: {}, inProgress: bad })).inProgress).toBeNull();
    }
  });
});
