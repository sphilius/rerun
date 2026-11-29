import { PILOT } from './pilot';
import type { EpisodeScript } from './types';

/** Every episode that has a script, by id. */
export const SCRIPTS: Record<string, EpisodeScript> = { pilot: PILOT };
