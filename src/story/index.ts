export * from './types';
export { CAST, SHOW, SPEAKERS } from './cast';
export { PILOT } from './pilot';
export { storyLines } from './time';

import { PILOT } from './pilot';
import type { EpisodeScript } from './types';

export const SCRIPTS: Record<string, EpisodeScript> = { pilot: PILOT };
