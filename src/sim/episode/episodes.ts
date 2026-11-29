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
  /** Episode 2, "Previously On": Sunny's party wave (beat 3), The Recap (beat 4), then the Titan with its first real part (beats 5 to 8). */
  'previously-on': {
    id: 'previously-on',
    phases: [
      { kind: 'battle', fight: WAVES['party-wave']! },
      { kind: 'battle', fight: FIGHTS.recap! },
      { kind: 'giant', giant: GIANTS['previously-on']! },
    ],
    retries: RETRIES,
  },
  /** Episode 3, "Cliffhanger": the lobby wave (beat 3), Static with Theo running in (beat 4), the giant fight at Halcyon Tower (beats 5 to 8). The first episode on the ratings-feed dial. */
  cliffhanger: {
    id: 'cliffhanger',
    phases: [
      { kind: 'battle', fight: WAVES['lobby-wave']! },
      { kind: 'battle', fight: FIGHTS.static! },
      { kind: 'giant', giant: GIANTS.cliffhanger! },
    ],
    retries: RETRIES,
    dial: true,
  },
};
