import type { EpisodeDef, EpisodeInput, EpisodeState } from '../sim/episode';
import type { RngState } from '../sim/rng';

/**
 * A debug switch for the browser check (R3.10): `?bot=style` (or `greedy`,
 * `random`) lets a bot play every input, reads every line at once and skips
 * the opening, so a headless browser runs an episode start to end. Never on
 * without the switch.
 */
export const AUTO_BOT: string | null = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('bot');

let rng: RngState | null = null;

export async function autoInput(ep: EpisodeDef, state: EpisodeState): Promise<EpisodeInput> {
  const [{ EPISODE_BOTS, chooseEpisodeInput }, { seedRng }] = await Promise.all([import('../bots/episodeBots'), import('../sim/rng')]);
  const bot = EPISODE_BOTS.find((b) => b.name === AUTO_BOT) ?? EPISODE_BOTS[EPISODE_BOTS.length - 1]!;
  rng ??= seedRng(1);
  let input: EpisodeInput;
  [input, rng] = chooseEpisodeInput(ep, state, bot, rng);
  return input;
}
