import type { SpeakerId } from './types';

/**
 * R20.2: the investigations on the City map. Before the fight, the crew looks
 * round the district: three clues, one witness, then a call on where the
 * Greylings are hiding. The right call springs an ambush (the sighting's
 * ambush fight); a wrong one plays the plain fight. Story as data, like every
 * other line, so the owner can rewrite it.
 */
export interface Clue {
  /** Short label on the hotspot. */
  label: string;
  /** Where the hotspot sits over the set, in percent of the screen. */
  at: readonly [number, number];
  /** What the crew finds. */
  text: string;
}

export interface Investigation {
  sighting: string;
  /** Who asks the questions (a hero speaker id). */
  lead: SpeakerId;
  intro: string;
  clues: readonly Clue[];
  witness: { name: string; lines: readonly string[] };
  question: string;
  /** Where they could be; `right` is the index of the true one. */
  options: readonly string[];
  right: number;
  /** Said when the call is right, and when it is wrong. */
  onRight: string;
  onWrong: string;
}

export const INVESTIGATIONS: Record<string, Investigation> = {
  'side-arcade-3': {
    sighting: 'side-arcade-3',
    lead: 'priya',
    intro: "The Old Arcade, shutter down. Ingrid has the owner's missing-person form. Leon has a torch.",
    clues: [
      { label: 'The change machine', at: [22, 46], text: 'Empty. Every token in the place has been fed into something, and the tokens are all 2006 issue.' },
      { label: 'Footprints', at: [50, 56], text: 'Grey dust, in a line, all going one way: toward the back. None coming out.' },
      { label: 'The prize counter', at: [78, 40], text: 'The prize shelf is untouched. Whoever is playing is not playing to win anything.' },
    ],
    witness: {
      name: 'Kebab shop owner, next door',
      lines: ["Three nights now, I hear the music from the back. The pinball, the old one. Same tune, over and over.", "The front's dark. It's the back room. Nobody's been in that room since they closed."],
    },
    question: 'Where are the Greylings?',
    options: ['Behind the front counter', 'In the back room, at the old pinball tables', 'Up on the roof, by the sign'],
    right: 1,
    onRight: 'The back room. They are standing at the pinball tables with their backs to the door, and they do not hear the crew come in.',
    onWrong: 'Nothing there. By the time the crew turns round, the Greylings have heard them and come out of the back room ready.',
  },
};

/** The investigation that comes before a sighting, if it has one. */
export const investigationFor = (sighting: string): Investigation | undefined => INVESTIGATIONS[sighting];

/** Which fight a call plays: the ambush when it names the hide, else the sighting's plain fight. */
export const callOutcome = (inv: Investigation, pick: number): 'ambush' | 'plain' => (pick === inv.right ? 'ambush' : 'plain');
