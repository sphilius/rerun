import { IllegalInput, type Rules } from '../core';
import { battleRules, legalInputs as battleInputs, type BattleInput } from '../battle';
import { nextU32, seedRng } from '../rng';
import type { EpisodeDef, EpisodeInput, EpisodeState, PhaseDef, RetryInput } from './types';

/**
 * Bumped whenever a change to the episode, the battle or a phase would alter
 * an existing episode replay, once codes are out in the world (from the first
 * OpenGame upload in R3). The golden episode test fails first as a reminder.
 */
export const EPISODE_VERSION = 1;

const RETRY: RetryInput = { retry: true };

export const isRetry = (input: EpisodeInput): input is RetryInput =>
  typeof input === 'object' && input !== null && (input as RetryInput).retry === true;

/**
 * An episode as one run of the rules: its playable phases in order, each one
 * from its own seed, so one seed and one input list replay the whole episode
 * and one share code shares it. Losing a phase offers a retry of that phase
 * (the try-fail beat); when the retries run out the episode is lost.
 */
export function episodeRules(ep: EpisodeDef): Rules<EpisodeState, EpisodeInput> {
  if (ep.phases.length === 0) throw new Error(`episode ${ep.id} has no phases`);
  return {
    id: `ep-${ep.id}`,
    version: EPISODE_VERSION,
    init: (seed) => initEpisode(ep, seed),
    step: (state, input) => stepEpisode(ep, state, input),
    isOver: (state) => state.outcome !== 'ongoing',
    score: (state) => (state.outcome === 'won' ? state.banked : 0),
  };
}

export function initEpisode(ep: EpisodeDef, seed: number): EpisodeState {
  let rng = seedRng(seed);
  const seeds: number[] = [];
  for (let i = 0; i < ep.phases.length; i++) {
    let s: number;
    [s, rng] = nextU32(rng);
    seeds.push(s);
  }
  const state: EpisodeState = {
    episode: ep.id,
    phase: 0,
    attempt: 0,
    seeds,
    battle: null,
    banked: 0,
    phaseScores: [],
    retries: 0,
    outcome: 'ongoing',
    rng,
  };
  startPhase(ep, state);
  return state;
}

/** The seed of a phase's attempt: the first try uses the phase seed, each retry a new one. */
export const attemptSeed = (base: number, attempt: number): number => (base + Math.imul(attempt, 0x9e3779b9)) >>> 0;

export const phaseOf = (ep: EpisodeDef, state: EpisodeState): PhaseDef => ep.phases[state.phase]!;

function startPhase(ep: EpisodeDef, s: EpisodeState): void {
  const phase = phaseOf(ep, s);
  const seed = attemptSeed(s.seeds[s.phase]!, s.attempt);
  s.battle = battleRules(phase.fight).init(seed);
}

/** Whether the current phase was lost and is waiting for the player to retry it. */
export function awaitingRetry(ep: EpisodeDef, state: EpisodeState): boolean {
  return state.outcome === 'ongoing' && state.battle !== null && state.battle.outcome === 'lost' && state.attempt < ep.retries;
}

/** Every input the player may make now. Bots, the screen and replays share this list. */
export function episodeInputs(ep: EpisodeDef, state: EpisodeState): EpisodeInput[] {
  if (state.outcome !== 'ongoing') return [];
  if (awaitingRetry(ep, state)) return [RETRY];
  return state.battle ? battleInputs(state.battle) : [];
}

function stepEpisode(ep: EpisodeDef, prev: EpisodeState, input: EpisodeInput): EpisodeState {
  if (prev.outcome !== 'ongoing') throw new IllegalInput('the episode is over');
  if (typeof input !== 'object' || input === null) throw new IllegalInput(`input is not an action: ${String(input)}`);
  const s: EpisodeState = { ...prev, seeds: [...prev.seeds], phaseScores: [...prev.phaseScores] };
  if (isRetry(input)) {
    if (!awaitingRetry(ep, s)) throw new IllegalInput('nothing to retry');
    s.attempt += 1;
    s.retries += 1;
    startPhase(ep, s);
    return s;
  }
  if (!s.battle || awaitingRetry(ep, s)) throw new IllegalInput('the phase is over: retry it');
  const rules = battleRules(phaseOf(ep, s).fight);
  s.battle = rules.step(s.battle, input as BattleInput);
  if (s.battle.outcome === 'won') {
    const score = rules.score(s.battle);
    s.banked += score;
    s.phaseScores.push(score);
    if (s.phase + 1 >= ep.phases.length) {
      s.outcome = 'won';
    } else {
      s.phase += 1;
      s.attempt = 0;
      startPhase(ep, s);
    }
  } else if (s.battle.outcome === 'lost' && s.attempt >= ep.retries) {
    s.outcome = 'lost';
  }
  return s;
}
