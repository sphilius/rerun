import type { EpisodeDef, EpisodeInput, EpisodeState } from '../sim/episode';
import type { RngState } from '../sim/rng';
import { DEV_TOOLS } from './devtools';

/**
 * A debug switch for the browser check (R3.10): `?bot=style` (or `greedy`,
 * `random`) lets a bot play every input, reads every line at once and skips
 * the opening, so a headless browser runs an episode start to end. Never on
 * without the switch, and never in the release build (R32).
 */
export const AUTO_BOT: string | null = !DEV_TOOLS || typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('bot');

/** R6: the finale's choice under `?bot=`: record ratings (the score), or `&ending=end` for the true ending. */
export const AUTO_ENDING: 'end' | 'record' = DEV_TOOLS && typeof location !== 'undefined' && new URLSearchParams(location.search).get('ending') === 'end' ? 'end' : 'record';

let rng: RngState | null = null;

/**
 * R6.8: watching a share code in the Director's Room. The recorded inputs are
 * played back in order, through the same screens a player sees; lines move on
 * by themselves at a reading pace, and nothing is saved.
 */
let watching: { inputs: readonly EpisodeInput[]; at: number } | null = null;

export function startWatching(inputs: readonly EpisodeInput[]): void {
  watching = { inputs, at: 0 };
}

export function stopWatching(): void {
  watching = null;
}

export const isWatching = (): boolean => watching !== null;

/** Whether inputs come from a bot or a recording rather than the player. */
export const autoActive = (): boolean => AUTO_BOT !== null || watching !== null;

/** How long a story line stays up when nobody presses Enter: a beat to read it while watching, a blink under a bot. */
export const autoLineMs = (): number => (watching ? 1400 : 40);

/** How long a menu shows before the input is made. */
export const autoPickMs = (): number => (watching ? 450 : 60);

export async function autoInput(ep: EpisodeDef, state: EpisodeState): Promise<EpisodeInput> {
  if (watching) {
    const input = watching.inputs[watching.at];
    if (!input) throw new Error('the recording has no more inputs');
    watching.at += 1;
    return input;
  }
  const [{ EPISODE_BOTS, chooseEpisodeInput }, { seedRng }] = await Promise.all([import('../bots/episodeBots'), import('../sim/rng')]);
  const bot = EPISODE_BOTS.find((b) => b.name === AUTO_BOT) ?? EPISODE_BOTS[EPISODE_BOTS.length - 1]!;
  rng ??= seedRng(1);
  let input: EpisodeInput;
  [input, rng] = chooseEpisodeInput(ep, state, bot, rng);
  return input;
}
