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
   * Episode 4, "Series Finale, Part 1" (R12, split from R6's finale on the owner's card of 3 Dec): Loopwyrm with
   * all five, Keisha running in (beats 3 and 4), then the giant fight at the broadcast mast with the real Chroma
   * Colossus (beats 5 to 8), the Garage giant. On the dial, and Loopwyrm is built from your replays (`withReel`).
   */
  'finale-part-one': {
    id: 'finale-part-one',
    phases: [
      { kind: 'battle', fight: FIGHTS.rerun! },
      { kind: 'giant', giant: GIANTS['series-finale']! },
    ],
    retries: RETRIES,
    dial: true,
  },
  /**
   * Episode 5, "Series Finale, Part 2" (R12): the Greylings on Stage 4, then Lord Achrom (R8.11), then the
   * finale's choice (beat 9). On the dial.
   */
  'series-finale': {
    id: 'series-finale',
    phases: [
      { kind: 'battle', fight: WAVES['mast-wave']! },
      { kind: 'battle', fight: BOSSES.achrom! },
    ],
    retries: RETRIES,
    dial: true,
    choice: { recordPct: 25 },
  },
};
