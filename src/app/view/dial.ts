import type { SaveData } from '../../save/save';
import { AUDIENCE_HIT, AUDIENCE_HP_PCT, AUDIENCE_FLAIR_BONUS } from '../../sim/battle';
import { AUDIENCE_NAMES, DEFAULT_AUDIENCE, audienceLevel, type EpisodeDef } from '../../sim/episode';
import { SEASON } from '../../story';

/** What the ratings-feed dial shows for an episode (R4.4): its audience level, where it came from, and what it does. */
export interface Dial {
  level: number;
  name: string;
  /** The episode whose ratings set it, or null for the first episode. */
  from: string | null;
  /** Whether that episode has a won run; if not, the level is the default normal night. */
  measured: boolean;
  effect: string;
}

/** The dial for an episode from the save: last week's last won ratings against last week's par. Null for an episode without the dial. */
export function dialFor(ep: EpisodeDef, save: SaveData): Dial | null {
  if (!ep.dial) return null;
  const i = SEASON.findIndex((e) => e.id === ep.id);
  const prev = i > 0 ? SEASON[i - 1]! : null;
  const last = prev ? save.episodes[prev.id]?.lastRatings : undefined;
  const level = prev ? audienceLevel(last, prev.par) : DEFAULT_AUDIENCE;
  return { level, name: AUDIENCE_NAMES[level]!, from: prev?.title ?? null, measured: last !== undefined, effect: dialEffect(level) };
}

export const dialEffect = (level: number): string =>
  level === 0 ? 'Monsters at their weakest; no time-slot bonus.' : `Monsters +${AUDIENCE_HP_PCT * level} % HP and +${AUDIENCE_HIT * level} per hit; a showy final blow +${AUDIENCE_FLAIR_BONUS * level} ratings.`;
