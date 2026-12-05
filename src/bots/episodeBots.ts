import { LINE_SECONDS } from '../story/season';
import { seedRng, type RngState } from '../sim/rng';
import { episodeInputs, episodeRules, isChoice, isGiantInput, isNext, isRetry, phaseOf, type EpisodeDef, type EpisodeInput, type EpisodeState, type Ending } from '../sim/episode';
import { attacksIn, greedyBot, monsterBeat, randomBot, secondsFor, spread, styleBot, type Bot, type Spread } from './bots';
import { chooseGiant, greedyGiant, randomGiant, styleGiant, type GiantBot } from './giantBots';

/** A whole-episode player: one battle bot and one giant bot, going on after a won phase and retrying a lost one whenever it may. */
export interface EpisodeBot {
  name: string;
  battle: Bot;
  giant: GiantBot;
  /** The finale's choice (R6); every bot plays for the score, so record ratings unless set. */
  ending?: Ending;
}

export const EPISODE_BOTS: readonly EpisodeBot[] = [
  { name: 'random', battle: randomBot, giant: randomGiant },
  { name: 'greedy', battle: greedyBot, giant: greedyGiant },
  { name: 'style', battle: styleBot, giant: styleGiant },
];

export function chooseEpisodeInput(ep: EpisodeDef, state: EpisodeState, bot: EpisodeBot, rng: RngState): [EpisodeInput, RngState] {
  const legal = episodeInputs(ep, state);
  const between = legal.find((i) => isRetry(i) || isNext(i));
  if (between) return [between, rng];
  if (legal.some(isChoice)) return [{ ending: bot.ending ?? 'record' }, rng];
  const phase = phaseOf(ep, state);
  if (phase.kind === 'giant') return chooseGiant(bot.giant, state.giant!, phase.giant, rng);
  return bot.battle.choose(state.battle!, phase.fight, rng);
}

export interface EpisodeRun {
  won: boolean;
  inputs: EpisodeInput[];
  score: number;
  state: EpisodeState;
}

export function runEpisodeBot(ep: EpisodeDef, bot: EpisodeBot, seed: number): EpisodeRun {
  const rules = episodeRules(ep);
  let state = rules.init(seed);
  let rng = seedRng((seed ^ 0xe915) >>> 0);
  const inputs: EpisodeInput[] = [];
  while (!rules.isOver(state)) {
    let input: EpisodeInput;
    [input, rng] = chooseEpisodeInput(ep, state, bot, rng);
    inputs.push(input);
    state = rules.step(state, input);
  }
  return { won: state.outcome === 'won', inputs, score: rules.score(state), state };
}

/** Reading time per story line, measured like the fight's time model (R29). */
export const SECONDS_PER_LINE = LINE_SECONDS;

export interface PhaseTime {
  phase: number;
  kind: 'battle' | 'giant';
  inputs: number;
  /** R8.7: of the inputs, the moves on the board. */
  moves: number;
  monsterAttacks: number;
  /** R29: of the inputs, the beats where the monster hit back (they play out longer). */
  monsterBeats: number;
  minutes: number;
}

/** Estimated minutes of each phase of a bot's run, retakes included, on the owner's measured time model. */
export function phaseTimes(ep: EpisodeDef, run: EpisodeRun, seed: number): PhaseTime[] {
  const rules = episodeRules(ep);
  let state = rules.init(seed);
  const out: PhaseTime[] = ep.phases.map((p, i) => ({ phase: i, kind: p.kind, inputs: 0, moves: 0, monsterAttacks: 0, monsterBeats: 0, minutes: 0 }));
  for (const input of run.inputs) {
    const at = state.phase;
    state = rules.step(state, input);
    // Moves only: the Garage's fit is a menu, timed apart (R5).
    if (isNext(input) || isRetry(input) || isChoice(input) || (isGiantInput(input) && input.titan === 'fit')) continue;
    const t = out[at]!;
    t.inputs += 1;
    if ('act' in input && input.act === 'move') t.moves += 1;
    t.monsterAttacks +=
      (state.battle ? attacksIn(state.battle.events) : 0) +
      (state.giant?.events.filter((e) => e.e === 'giant-hit').length ?? 0);
    if (monsterBeat([...(state.battle?.events ?? []), ...(state.giant?.events ?? [])])) t.monsterBeats += 1;
  }
  for (const t of out) t.minutes = secondsFor(t.inputs, t.monsterBeats, t.kind) / 60;
  return out;
}

export interface EpisodeReport {
  bot: string;
  winRate: number;
  score: Spread;
  retries: Spread;
  /** Median minutes per phase over the won runs. */
  phaseMinutes: number[];
  /** Median minutes of all phases together over the won runs. */
  playMinutes: number;
}

export function episodePlaytest(ep: EpisodeDef, bot: EpisodeBot, seeds: number, from = 1): EpisodeReport {
  const runs = Array.from({ length: seeds }, (_, i) => ({ seed: from + i, run: runEpisodeBot(ep, bot, from + i) }));
  const won = runs.filter((r) => r.run.won);
  const times = won.map((r) => phaseTimes(ep, r.run, r.seed));
  return {
    bot: bot.name,
    winRate: won.length / runs.length,
    score: spread(runs.map((r) => r.run.score)),
    retries: spread(runs.map((r) => r.run.state.retries)),
    phaseMinutes: ep.phases.map((_, i) => spread(times.map((t) => t[i]!.minutes)).median),
    playMinutes: spread(times.map((t) => t.reduce((a, x) => a + x.minutes, 0))).median,
  };
}
