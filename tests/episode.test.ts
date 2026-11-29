import { describe, expect, it } from 'vitest';
import { IllegalInput, runReplay, type Replay } from '../src/sim/core';
import { FIGHTS, laughTrack, type FightDef } from '../src/sim/battle';
import {
  EPISODES,
  EPISODE_VERSION,
  attemptSeed,
  awaitingRetry,
  emptyReport,
  episodeInputs,
  episodeRules,
  type EpisodeDef,
  type EpisodeInput,
  type EpisodeState,
} from '../src/sim/episode';
import { episodeCodec, NEXT_BYTE, RETRY_BYTE } from '../src/save/episodeCodec';
import { BadShareCode, decodeShareCode, encodeShareCode } from '../src/save/shareCode';
import { EPISODE_BOTS, runEpisodeBot } from '../src/bots/episodeBots';

const tiny = (id: string, hp: number): FightDef => ({ ...FIGHTS.duo!, id, monster: laughTrack(hp, 1) });
/** Two short fights back to back, so the tests can cross a phase quickly. */
const twoFights: EpisodeDef = {
  id: 'two',
  phases: [
    { kind: 'battle', fight: tiny('one', 10) },
    { kind: 'battle', fight: tiny('two', 10) },
  ],
  retries: 1,
};
/** A fight nobody can win in time, to reach a lost phase. */
const hopeless: EpisodeDef = {
  id: 'hopeless',
  phases: [{ kind: 'battle', fight: { ...tiny('wall', 999), maxRounds: 2 } }],
  retries: 1,
};

/** Plays an episode with a fixed choice rule: the first legal input every time. */
function playFirst(ep: EpisodeDef, seed: number, limit = 500): { inputs: EpisodeInput[]; state: EpisodeState } {
  const rules = episodeRules(ep);
  let state = rules.init(seed);
  const inputs: EpisodeInput[] = [];
  while (!rules.isOver(state) && inputs.length < limit) {
    const input = episodeInputs(ep, state)[0]!;
    inputs.push(input);
    state = rules.step(state, input);
  }
  return { inputs, state };
}

/** Morph, then mix or strike: enough to win the tiny fights. */
function playToWin(ep: EpisodeDef, seed: number): { inputs: EpisodeInput[]; state: EpisodeState } {
  const rules = episodeRules(ep);
  let state = rules.init(seed);
  const inputs: EpisodeInput[] = [];
  while (!rules.isOver(state) && inputs.length < 500) {
    const legal = episodeInputs(ep, state);
    const pick =
      legal.find((i) => 'next' in i) ??
      legal.find((i) => 'act' in i && i.act === 'mix') ??
      legal.find((i) => 'act' in i && i.act === 'morph') ??
      legal.find((i) => 'act' in i && i.act === 'strike') ??
      legal[0]!;
    inputs.push(pick);
    state = rules.step(state, pick);
  }
  return { inputs, state };
}

describe('episodes', () => {
  it('wait for "next" after a won phase, with the won phase still in view', () => {
    const rules = episodeRules(twoFights);
    const { inputs } = playToWin(twoFights, 3);
    let state = rules.init(3);
    for (const i of inputs.slice(0, inputs.findIndex((x) => 'next' in x))) state = rules.step(state, i);
    expect(episodeInputs(twoFights, state)).toEqual([{ next: true }]);
    expect(state.battle!.outcome).toBe('won');
    expect(state.phaseScores).toHaveLength(1);
    expect(() => rules.step(state, { hero: 0, act: 'strike' })).toThrow(IllegalInput);
    expect(() => rules.step(rules.init(3), { next: true })).toThrow(IllegalInput);
    state = rules.step(state, { next: true });
    expect(state.phase).toBe(1);
    expect(state.battle!.round).toBe(1);
  });

  it('play their phases in order and add up the phase scores', () => {
    const { state } = playToWin(twoFights, 3);
    expect(state.outcome).toBe('won');
    expect(state.phase).toBe(1);
    expect(state.phaseScores).toHaveLength(2);
    expect(state.banked).toBe(state.phaseScores[0]! + state.phaseScores[1]!);
    expect(episodeRules(twoFights).score(state)).toBe(state.banked);
  });

  it('start each phase from its own seed, drawn from the episode seed', () => {
    const rules = episodeRules(twoFights);
    const a = rules.init(5);
    const b = rules.init(5);
    const c = rules.init(6);
    expect(a.seeds).toEqual(b.seeds);
    expect(a.seeds).not.toEqual(c.seeds);
    expect(new Set(a.seeds).size).toBe(2);
  });

  it('replay to the same state and score every time', () => {
    const rules = episodeRules(twoFights);
    const { inputs, state } = playToWin(twoFights, 11);
    const replay: Replay<EpisodeInput> = { rules: rules.id, version: EPISODE_VERSION, seed: 11, inputs };
    const first = runReplay(rules, replay);
    expect(first.score).toBe(rules.score(state));
    for (let i = 0; i < 5; i++) expect(runReplay(rules, replay).hash).toBe(first.hash);
  });

  it('offer only a retry after a lost phase, and lose the episode when retries run out', () => {
    const rules = episodeRules(hopeless);
    let state = rules.init(1);
    while (!awaitingRetry(hopeless, state)) state = rules.step(state, episodeInputs(hopeless, state)[0]!);
    expect(episodeInputs(hopeless, state)).toEqual([{ retry: true }]);
    expect(() => rules.step(state, { hero: 0, act: 'strike' })).toThrow(IllegalInput);
    state = rules.step(state, { retry: true });
    expect(state.attempt).toBe(1);
    expect(state.retries).toBe(1);
    expect(state.battle!.round).toBe(1);
    expect(state.battle!.outcome).toBe('ongoing');
    while (!rules.isOver(state)) state = rules.step(state, episodeInputs(hopeless, state)[0]!);
    expect(state.outcome).toBe('lost');
    expect(rules.score(state)).toBe(0);
  });

  it('give a retry a fresh roll of the dice', () => {
    expect(attemptSeed(1234, 1)).not.toBe(attemptSeed(1234, 0));
    expect(attemptSeed(1234, 0)).toBe(1234);
  });

  it('refuse a retry when nothing was lost, and any input after the end', () => {
    const rules = episodeRules(twoFights);
    expect(() => rules.step(rules.init(1), { retry: true })).toThrow(IllegalInput);
    const { state } = playToWin(twoFights, 3);
    expect(() => rules.step(state, { hero: 0, act: 'strike' })).toThrow(IllegalInput);
    expect(() => rules.step(rules.init(1), null as unknown as EpisodeInput)).toThrow(IllegalInput);
  });

  it('match a recorded golden result (update only on purpose; after R3 also bump EPISODE_VERSION)', () => {
    const ep = EPISODES.pilot!;
    const rules = episodeRules(ep);
    const { inputs } = playFirst(ep, 1234, 40);
    const r = runReplay(rules, { rules: rules.id, version: EPISODE_VERSION, seed: 1234, inputs });
    expect({ hash: r.hash, applied: r.applied, score: r.score }).toMatchInlineSnapshot(`
      {
        "applied": 40,
        "hash": "dd55e276",
        "score": 0,
      }
    `);
  });
});

describe('episode share codes', () => {
  it('round-trip a whole episode, retries included, and replay to the same hash', () => {
    const rules = episodeRules(hopeless);
    const { inputs } = playFirst(hopeless, 8);
    expect(inputs.some((i) => 'retry' in i)).toBe(true);
    const replay: Replay<EpisodeInput> = { rules: rules.id, version: EPISODE_VERSION, seed: 8, inputs };
    const back = decodeShareCode(encodeShareCode(replay, episodeCodec), episodeCodec);
    expect(back).toEqual(replay);
    expect(runReplay(rules, back).hash).toBe(runReplay(rules, replay).hash);
  });

  it('decode the Titan bytes and reject bytes that are no input', () => {
    expect(episodeCodec.decode(RETRY_BYTE)).toEqual({ retry: true });
    expect(episodeCodec.decode(NEXT_BYTE)).toEqual({ next: true });
    expect(episodeCodec.encode({ next: true })).toBe(NEXT_BYTE);
    expect(episodeCodec.decode(0x81)).toEqual({ titan: 'guard' });
    expect(() => episodeCodec.decode(0x84)).toThrow(BadShareCode);
    expect(() => episodeCodec.decode(0x5f)).toThrow(BadShareCode);
  });
});

describe('the report card (hero rankings later weigh it with ratings)', () => {
  const ep = EPISODES.pilot!;
  const runs = Array.from({ length: 40 }, (_, i) => runEpisodeBot(ep, EPISODE_BOTS[2]!, i + 1));
  const won = runs.filter((r) => r.won);

  it('starts empty', () => {
    expect(episodeRules(ep).init(1).report).toEqual(emptyReport());
  });

  it('keeps ratings apart from mission numbers, and its ratings match the score of a win', () => {
    expect(won.length).toBeGreaterThan(0);
    for (const r of won) {
      expect(r.state.report.ratings).toBe(r.score);
      expect(r.state.report.inputs).toBe(r.inputs.filter((i) => !('retry' in i) && !('next' in i)).length);
      expect(r.state.report.retries).toBe(r.inputs.filter((i) => 'retry' in i).length);
    }
  });

  it('counts every round played, the colour mixes found, and the building saved or lost', () => {
    for (const r of won) {
      const rep = r.state.report;
      expect(rep.rounds).toBeGreaterThanOrEqual(r.state.battle === null ? 3 : 2);
      expect(rep.buildingsSaved + rep.buildingsLost).toBeLessThanOrEqual(1 + rep.retries);
      expect(rep.buildingsSaved).toBe(r.state.giant!.building.hp > 0 ? 1 : 0);
      expect(new Set(rep.mixesFound).size).toBe(rep.mixesFound.length);
    }
    expect(won.some((r) => r.state.report.mixesFound.includes('violet'))).toBe(true);
    expect(won.some((r) => r.state.report.damageTaken > 0)).toBe(true);
  });

  it('notes city damage when the hospital is hit', () => {
    const greedy = Array.from({ length: 40 }, (_, i) => runEpisodeBot(ep, EPISODE_BOTS[1]!, i + 1));
    expect(greedy.some((r) => r.state.report.cityDamage > 0)).toBe(true);
  });
});
