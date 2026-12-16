import { IllegalInput, type Rules } from '../core';
import { COLOURS, battleRules, crewCode, initBattle, legalInputs as battleInputs, type BattleInput } from '../battle';
import { giantInputs, giantRules, kitFromReport, type GiantInput } from '../giant';
import { nextU32, seedRng } from '../rng';
import { reelCode } from './reel';
import type { ChoiceInput, EpisodeDef, EpisodeInput, EpisodeState, NextInput, PhaseDef, ReportCard, RetakeInput, RetryInput } from './types';

/**
 * Bumped whenever a change to the episode, the battle or a phase would alter
 * an existing episode replay, once codes are out in the world (from the first
 * OpenGame upload in R3). The golden episode test fails first as a reminder.
 */
export const EPISODE_VERSION = 12;

const RETRY: RetryInput = { retry: true };
const NEXT: NextInput = { next: true };
const RETAKE: RetakeInput = { retake: true };

export const isRetake = (input: EpisodeInput): input is RetakeInput =>
  typeof input === 'object' && input !== null && (input as RetakeInput).retake === true;

/** R43: whether the episode's one Retake can be used now: mid-fight, after at least one input this round. */
export function canRetake(state: EpisodeState): boolean {
  return state.outcome === 'ongoing' && !state.retaken && !!state.battle && state.battle.outcome === 'ongoing' && (state.roundStart?.inputs ?? 0) > 0;
}

export const isNext = (input: EpisodeInput): input is NextInput =>
  typeof input === 'object' && input !== null && (input as NextInput).next === true;

export const isRetry = (input: EpisodeInput): input is RetryInput =>
  typeof input === 'object' && input !== null && (input as RetryInput).retry === true;

export const isChoice = (input: EpisodeInput): input is ChoiceInput =>
  typeof input === 'object' && input !== null && ((input as ChoiceInput).ending === 'end' || (input as ChoiceInput).ending === 'record');

export const ENDINGS: readonly ChoiceInput[] = [{ ending: 'end' }, { ending: 'record' }];

export const isGiantInput = (input: EpisodeInput): input is GiantInput =>
  typeof input === 'object' && input !== null && typeof (input as GiantInput).titan === 'string';

/**
 * An episode as one run of the rules: its playable phases in order, each one
 * from its own seed, so one seed and one input list replay the whole episode
 * and one share code shares it. Winning a phase banks its score and waits for
 * "next", so the screen can show how it ended. Losing a phase offers a retry
 * of that phase (the try-fail beat); when the retries run out the episode is lost.
 */
export function episodeRules(ep: EpisodeDef): Rules<EpisodeState, EpisodeInput> {
  if (ep.phases.length === 0) throw new Error(`episode ${ep.id} has no phases`);
  return {
    id: episodeRulesId(ep),
    version: EPISODE_VERSION,
    init: (seed) => initEpisode(ep, seed),
    step: (state, input) => stepEpisode(ep, state, input),
    isOver: (state) => state.outcome !== 'ongoing',
    score: (state) => (state.outcome === 'won' ? state.banked : 0),
  };
}

/** `ep-<id>`, with `-a<level>` for an episode built for an audience above 0, and `-r<mixes>` for Loopwyrm's reel (R6). */
export const episodeRulesId = (ep: EpisodeDef): string =>
  `ep-${ep.id}${ep.audience ? `-a${ep.audience}` : ''}${ep.reel ? `-r${reelCode(ep.reel)}` : ''}${crewCode(ep.crew) ? `-c${crewCode(ep.crew)}` : ''}${ep.ash ? `-x${ep.ash}` : ''}${ep.friendlyFire === false ? '-n' : ''}`;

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
    giant: null,
    suited: [],
    banked: 0,
    phaseScores: [],
    retries: 0,
    report: emptyReport(),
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
  s.battle = phase.kind === 'battle' ? initBattle(phase.fight, seed, s.suited, s.hp ?? {}) : null;
  // R59: the giant fight's cards and head start come from how the episode went so far.
  s.giant = phase.kind === 'giant' ? giantRules(phase.giant, kitFromReport(phase.giant, s.report)).init(seed) : null;
  if (s.battle) s.roundStart = { battle: s.battle, inputs: 0 };
  else delete s.roundStart;
}

/** The outcome of the phase being played. */
export function phaseOutcome(state: EpisodeState): 'ongoing' | 'won' | 'lost' {
  return state.battle?.outcome ?? state.giant?.outcome ?? 'ongoing';
}

/** Whether the current phase was lost and is waiting for the player to retry it. */
export function awaitingRetry(ep: EpisodeDef, state: EpisodeState): boolean {
  return state.outcome === 'ongoing' && phaseOutcome(state) === 'lost' && state.attempt < ep.retries;
}

/** Whether the current phase was won and the episode waits to go on to the next phase. */
export function awaitingNext(state: EpisodeState): boolean {
  return state.outcome === 'ongoing' && phaseOutcome(state) === 'won' && state.phase + 1 < state.seeds.length;
}

/** R6: whether the last phase was won and the episode waits for the finale's choice. */
export function awaitingChoice(state: EpisodeState): boolean {
  return state.outcome === 'ongoing' && phaseOutcome(state) === 'won' && state.phase + 1 >= state.seeds.length;
}

/** R6: the record-ratings bonus an episode's ratings would earn. */
export const recordBonus = (ep: EpisodeDef, ratings: number): number => Math.floor((ratings * (ep.choice?.recordPct ?? 0)) / 100);

/** R50, Royce's notes: the ratings Evermore pays when an episode is won with at least as many Greylings finished on camera as Royce's note asked for. */
export const NOTE_BONUS = 30;

/** R50: Royce's note's bonus for a won episode, from the Greylings its won fights finished; 0 when it has no note or the note was not kept. */
export const noteBonus = (ep: EpisodeDef, r: ReportCard): number => (ep.note && (r.greylings?.finished?.length ?? 0) >= ep.note ? NOTE_BONUS : 0);

/** Every input the player may make now. Bots, the screen and replays share this list. */
export function episodeInputs(ep: EpisodeDef, state: EpisodeState): EpisodeInput[] {
  if (state.outcome !== 'ongoing') return [];
  if (awaitingRetry(ep, state)) return [RETRY];
  if (awaitingNext(state)) return [NEXT];
  if (awaitingChoice(state)) return [...ENDINGS];
  const phase = phaseOf(ep, state);
  if (phase.kind === 'giant') return state.giant ? giantInputs(phase.giant, state.giant) : [];
  return state.battle ? [...battleInputs(state.battle), ...(canRetake(state) ? [RETAKE] : [])] : [];
}

function stepEpisode(ep: EpisodeDef, prev: EpisodeState, input: EpisodeInput): EpisodeState {
  if (prev.outcome !== 'ongoing') throw new IllegalInput('the episode is over');
  if (typeof input !== 'object' || input === null) throw new IllegalInput(`input is not an action: ${String(input)}`);
  const s: EpisodeState = {
    ...prev,
    seeds: [...prev.seeds],
    suited: [...prev.suited],
    ...(prev.hp ? { hp: { ...prev.hp } } : {}),
    phaseScores: [...prev.phaseScores],
    report: {
      ...prev.report,
      mixesFound: [...prev.report.mixesFound],
      ...(prev.report.greylings
        ? { greylings: { met: [...prev.report.greylings.met], lost: [...prev.report.greylings.lost], ...(prev.report.greylings.finished ? { finished: [...prev.report.greylings.finished] } : {}) } }
        : {}),
    },
  };
  if (isNext(input)) {
    if (!awaitingNext(s)) throw new IllegalInput('nothing to go on from');
    // R33: whoever ends a won fight in a suit keeps it on for the next one. A hero who sat this fight out keeps what they had.
    const fought = s.battle;
    if (fought) s.suited = COLOURS.filter((c) => (fought.heroes.some((h) => h.colour === c) ? fought.heroes.some((h) => h.colour === c && h.morphed && !h.down) : s.suited.includes(c)));
    // R49.4: and their HP comes with them (a hero down at the end gets up with the floor of it, in initBattle).
    if (fought) s.hp = { ...s.hp, ...Object.fromEntries(fought.heroes.map((h) => [h.colour, h.down ? 0 : h.hp])) };
    s.phase += 1;
    s.attempt = 0;
    startPhase(ep, s);
    return s;
  }
  if (isRetry(input)) {
    if (!awaitingRetry(ep, s)) throw new IllegalInput('nothing to retry');
    s.attempt += 1;
    s.retries += 1;
    s.report.retries += 1;
    startPhase(ep, s);
    return s;
  }
  if (isRetake(input)) {
    if (!canRetake(s)) throw new IllegalInput('no Retake now');
    // The battle never changes a state it is given, so the saved one is safe to go back to.
    // The round's opening is played back with nothing to animate: the screen cuts to it.
    s.battle = { ...s.roundStart!.battle, events: [] };
    s.roundStart = { battle: s.battle, inputs: 0 };
    s.retaken = true;
    return s;
  }
  if (isChoice(input)) {
    if (!awaitingChoice(s)) throw new IllegalInput('nothing to choose');
    const bonus = input.ending === 'record' ? recordBonus(ep, s.report.ratings) : 0;
    s.report.ending = input.ending;
    s.report.recordBonus = bonus;
    s.report.ratings += bonus;
    s.banked += bonus;
    s.outcome = 'won';
    return s;
  }
  if (awaitingChoice(s)) throw new IllegalInput('the episode waits for the finale choice');
  if (awaitingRetry(ep, s)) throw new IllegalInput('the phase is over: retry it');
  if (awaitingNext(s)) throw new IllegalInput('the phase is won: go on to the next one');
  const phase = phaseOf(ep, s);
  let score = 0;
  if (phase.kind === 'giant') {
    if (!s.giant || !isGiantInput(input)) throw new IllegalInput(`not a giant-fight input: ${JSON.stringify(input)}`);
    const rules = giantRules(phase.giant);
    s.giant = rules.step(s.giant, input);
    score = rules.score(s.giant);
  } else {
    if (!s.battle || isGiantInput(input)) throw new IllegalInput(`not a battle input: ${JSON.stringify(input)}`);
    const rules = battleRules(phase.fight);
    s.battle = rules.step(s.battle, input as BattleInput);
    score = rules.score(s.battle);
    // R43: a new round (or the fight's end) is where a Retake would go back to.
    const at = s.roundStart;
    s.roundStart = at && at.battle.round === s.battle.round && s.battle.outcome === 'ongoing' ? { battle: at.battle, inputs: at.inputs + 1 } : { battle: s.battle, inputs: 0 };
  }
  noteStep(s);
  const outcome = phaseOutcome(s);
  if (outcome === 'won') {
    if (s.battle?.squads?.length) noteGreylings(s.report, s.battle.squads);
    s.report.ratings += score;
    s.banked += score;
    s.phaseScores.push(score);
    if (s.phase + 1 >= ep.phases.length) {
      const bonus = noteBonus(ep, s.report);
      if (bonus) {
        s.report.noteBonus = bonus;
        s.report.ratings += bonus;
        s.banked += bonus;
      }
    }
    if (s.phase + 1 >= ep.phases.length && !ep.choice) s.outcome = 'won';
  } else if (outcome === 'lost' && s.attempt >= ep.retries) {
    s.outcome = 'lost';
  }
  return s;
}

export function emptyReport(): ReportCard {
  return {
    ratings: 0,
    rounds: 0,
    inputs: 0,
    retries: 0,
    heroesDowned: 0,
    suitBreaks: 0,
    damageTaken: 0,
    mixesFound: [],
    finales: 0,
    cityDamage: 0,
    buildingsSaved: 0,
    buildingsLost: 0,
  };
}

/** R8.13: the fates of a won fight's Greylings, onto the report card (a retaken fight's are forgotten with it). */
function noteGreylings(r: ReportCard, squads: readonly { bodies: readonly { id: number; fate: string; cause?: string; ash?: true }[] }[]): void {
  const g = (r.greylings ??= { met: [], lost: [] });
  for (const q of squads)
    for (const b of q.bodies) {
      // R50: an ash soldier is already lost; it is not one of the people who can come home.
      if (b.ash) continue;
      if (!g.met.includes(b.id)) g.met.push(b.id);
      if (b.fate === 'destroyed' && !g.lost.includes(b.id)) g.lost.push(b.id);
      // R50: a hero finished it for the cameras (Royce's notes count these).
      if (b.fate === 'destroyed' && b.cause === 'finish' && !g.finished?.includes(b.id)) (g.finished ??= []).push(b.id);
    }
  g.met.sort((a, b) => a - b);
  g.lost.sort((a, b) => a - b);
  g.finished?.sort((a, b) => a - b);
}

/** Adds what the last input did to the report card, from the phase's events. */
function noteStep(s: EpisodeState): void {
  const r = s.report;
  r.inputs += 1;
  for (const e of s.battle?.events ?? []) {
    if (e.e === 'round') r.rounds += 1;
    else if (e.e === 'down') r.heroesDowned += 1;
    else if (e.e === 'suit-break') r.suitBreaks += 1;
    else if (e.e === 'monster-hit') r.damageTaken += e.dmg;
    else if (e.e === 'finale') r.finales += 1;
    else if (e.e === 'mix' && !r.mixesFound.includes(e.mix)) r.mixesFound.push(e.mix);
    else if (e.e === 'camera-lost') r.camerasLost = (r.camerasLost ?? 0) + 1;
  }
  for (const e of s.giant?.events ?? []) {
    if (e.e === 'round') r.rounds += 1;
    else if (e.e === 'giant-hit' && e.target === 'titan') r.damageTaken += e.dmg;
    else if (e.e === 'giant-hit' && e.target === 'building') r.cityDamage += e.dmg;
    else if (e.e === 'building-falls') r.buildingsLost += 1;
    else if (e.e === 'knock-through') r.cityDamage += e.city;
    else if (e.e === 'won' && s.giant!.building.hp > 0) r.buildingsSaved += 1;
  }
  if (phaseOutcome(s) !== 'ongoing') r.rounds += 1;
}
