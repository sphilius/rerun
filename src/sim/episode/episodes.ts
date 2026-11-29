import { FIGHTS, WAVES } from '../battle';
import { GIANTS } from '../giant';
import type { EpisodeDef } from './types';

/** Retries per phase for now (a placeholder): the feed holds for two more takes. */
export const RETRIES = 2;

/** Episode 1, "Pilot": the Extras (beat 3), Laugh Track (beat 4), then the giant fight with the foam Titan (beats 5 to 8). */
export const EPISODES: Record<string, EpisodeDef> = {
  pilot: {
    id: 'pilot',
    phases: [
      { kind: 'battle', fight: WAVES['pilot-wave']! },
      { kind: 'battle', fight: FIGHTS.pilot! },
      { kind: 'giant', giant: GIANTS.pilot! },
    ],
    retries: RETRIES,
  },
};
