import { FIGHTS, WAVES } from '../battle';
import type { EpisodeDef } from './types';

/** Retries per phase for now (a placeholder): the feed holds for two more takes. */
export const RETRIES = 2;

/** Episode 1, "Pilot". R2 adds the foot-soldier wave and the giant fight around the main fight. */
export const EPISODES: Record<string, EpisodeDef> = {
  pilot: {
    id: 'pilot',
    phases: [
      { kind: 'battle', fight: WAVES['pilot-wave']! },
      { kind: 'battle', fight: FIGHTS.pilot! },
    ],
    retries: RETRIES,
  },
};
