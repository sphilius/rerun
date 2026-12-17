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
  /** Episode 2, "Previously On" (R50): the hospital ward wave (beat 3), Gargolem with Marco and Keisha alone (beat 4), then the Colossus with its first real part (beats 5 to 8). Royce's first note: finish one. */
  'previously-on': {
    id: 'previously-on',
    phases: [
      { kind: 'battle', fight: WAVES['ward-wave']! },
      { kind: 'battle', fight: FIGHTS.recap! },
      { kind: 'giant', giant: GIANTS['previously-on']! },
    ],
    retries: RETRIES,
    note: 1,
  },
  /** Episode 3, "Cliffhanger" (R50): Dolly's party wave (beat 3), Inklash with Dolly stepping in (beat 4), the giant fight at Evermore Tower (beats 5 to 8). The first episode on the ratings-feed dial. */
  cliffhanger: {
    id: 'cliffhanger',
    phases: [
      { kind: 'battle', fight: WAVES['party-wave']! },
      { kind: 'battle', fight: FIGHTS.static! },
      { kind: 'giant', giant: GIANTS.cliffhanger! },
    ],
    retries: RETRIES,
    dial: true,
    note: 1,
  },
  /** Episode 4 (R50), "Terms and Conditions": Leon and Ingrid at the courthouse, then Rustquill, then the giant fight. */
  'terms-and-conditions': {
    id: 'terms-and-conditions',
    phases: [
      { kind: 'battle', fight: WAVES['court-wave']! },
      { kind: 'battle', fight: FIGHTS.rustquill! },
      { kind: 'giant', giant: GIANTS['terms-and-conditions']! },
    ],
    retries: RETRIES,
    dial: true,
    note: 2,
  },
  /** Episode 6 (R50), "The Notes": Royce's Greylings, then Inklash again; no giant, the episode ends on the crew splitting. */
  'the-notes': {
    id: 'the-notes',
    phases: [
      { kind: 'battle', fight: WAVES['notes-wave']! },
      { kind: 'battle', fight: FIGHTS['static-2']! },
    ],
    retries: RETRIES,
    dial: true,
  },
  /** Episode 7 (R50), "Master Tape": the vault door without Keisha, Spoolwick, then the giant fight. */
  'master-tape': {
    id: 'master-tape',
    phases: [
      { kind: 'battle', fight: WAVES['vault-wave']! },
      { kind: 'battle', fight: FIGHTS.spoolwick! },
      { kind: 'giant', giant: GIANTS['master-tape']! },
    ],
    retries: RETRIES,
    dial: true,
  },
  /**
   * Episode 5, "Rerun" (was "Series Finale, Part 1" (R12, split from R6's finale on the owner's card of 3 Dec): Loopwyrm with
   * all five from the start (R50; beats 3 and 4), then the giant fight at the broadcast mast with the real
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
    note: 2,
  },
  /**
   * Episode 8, "Series Finale" (R12 as Part 2; R50): the Greylings on Stage 4, then Lord Achrom (R8.11), then the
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
