import { BOSSES, FIGHTS, WAVES } from '../battle';
import { GIANTS } from '../giant';
import type { EpisodeDef } from './types';

/** Retries per phase for now (a placeholder): the feed holds for two more takes. */
export const RETRIES = 2;

/** Episode 1, "Pilot": the Greylings (beat 3), Solvent (beat 4), then the giant fight with the foam Colossus (beats 5 to 8). */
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
  /** Episode 2, "Previously On": Dolly's party wave (beat 3), Gargolem (beat 4), then the Colossus with its first real part (beats 5 to 8). */
  'previously-on': {
    id: 'previously-on',
    phases: [
      { kind: 'battle', fight: WAVES['party-wave']! },
      { kind: 'battle', fight: FIGHTS.recap! },
      { kind: 'giant', giant: GIANTS['previously-on']! },
    ],
    retries: RETRIES,
  },
  /** Episode 3, "Cliffhanger": the lobby wave (beat 3), Inklash with Leon running in (beat 4), the giant fight at Evermore Tower (beats 5 to 8). The first episode on the ratings-feed dial. */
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
  /**
   * Episode 4, "Series Finale" (R6): the four against the Greylings on Stage 4 (beat 3), Loopwyrm with all five,
   * Keisha running in (beat 4), the giant fight at the broadcast mast (beats 5 to 8), then the finale's choice
   * (beat 9). On the dial, and Loopwyrm is built from your replays (its reel, `withReel`).
   */
  'series-finale': {
    id: 'series-finale',
    phases: [
      { kind: 'battle', fight: WAVES['studio-wave']! },
      { kind: 'battle', fight: FIGHTS.rerun! },
      { kind: 'giant', giant: GIANTS['series-finale']! },
      { kind: 'battle', fight: BOSSES.achrom! },
    ],
    retries: RETRIES,
    dial: true,
    choice: { recordPct: 25 },
  },
};
