import { PILOT } from './pilot';
import { PREVIOUSLY_ON } from './previouslyOn';
import { CLIFFHANGER } from './cliffhanger';
import type { EpisodeScript } from './types';

/** Every episode that has a script, by id. */
export const SCRIPTS: Record<string, EpisodeScript> = { pilot: PILOT, 'previously-on': PREVIOUSLY_ON, cliffhanger: CLIFFHANGER };
