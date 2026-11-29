import { seedRng, type RngState } from '../sim/rng';
import { episodeInputs, episodeRules, isNext, isRetry, phaseOf, type EpisodeDef, type EpisodeInput, type EpisodeState } from '../sim/episode';
import { greedyBot, randomBot, styleBot, type Bot } from './bots';
import { greedyGiant, randomGiant, styleGiant, type GiantBot } from './giantBots';

/** A whole-episode player: one battle bot and one giant bot, going on after a won phase and retrying a lost one whenever it may. */
export interface EpisodeBot {
  name: string;
  battle: Bot;
  giant: GiantBot;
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
  const phase = phaseOf(ep, state);
  if (phase.kind === 'giant') return bot.giant.choose(state.giant!, phase.giant, rng);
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
