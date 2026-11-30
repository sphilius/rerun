import type { EpisodeScript } from './types';

/**
 * Episode 1, "Pilot", on the owner's ten classic beats. A placeholder draft:
 * every line is for the owner to rewrite. The order holds the scenes and the
 * playable phases (by their index in the episode definition).
 */
export const PILOT: EpisodeScript = {
  episode: 'pilot',
  number: 1,
  title: 'Pilot',
  scenes: [
    {
      id: 'cold-open',
      beat: 1,
      art: 'studio',
      lines: [
        { who: 'caption', text: 'Stage 4, the Evermore lot. Twenty years after the last episode of Chroma Crew!' },
        { who: 'director', text: 'Reyes! You are the stunt double. Fall like you mean it.' },
        { who: 'dex', text: 'I always mean it.' },
        { who: 'caption', text: 'On a monitor by the craft table, an old episode plays. The laugh track keeps going after the joke ends.' },
      ],
    },
    {
      id: 'threat',
      beat: 2,
      art: 'monitor-cracks',
      lines: [
        { who: 'caption', text: 'The monitor cracks. Laughter pours out of it, and so do the Greylings: grey imps in cracked porcelain masks, from scripts that were never filmed.' },
        { who: 'dex', text: 'Those were cut in 2006.' },
        { who: 'caption', text: 'Cal still has the morpher. It was never a prop.' },
      ],
    },
    {
      id: 'confront',
      beat: 4,
      art: 'laugh-track',
      lines: [
        { who: 'caption', text: 'The last Greyling falls. Something bigger steps out of the screen, a gecko-man melting like wax, a dark crystal glowing at the tip of its tail.' },
        { who: 'monster', text: 'You were funnier in 2006.' },
        { who: 'dex', text: 'Everyone was.' },
      ],
    },
    {
      id: 'grow',
      beat: 5,
      art: 'grow',
      lines: [
        { who: 'caption', text: 'Somewhere a phone is filming. The laughter swells, and Solvent swells with it, up past the lighting rig and through the roof.' },
      ],
    },
    {
      id: 'combine',
      beat: 6,
      art: 'titan-prop',
      lines: [
        { who: 'priya', text: 'Tell me the Colossus is not still in Storage C.' },
        { who: 'dex', text: 'It is foam, Ingrid.' },
        { who: 'priya', text: 'So were the monsters, until tonight. Whatever the show filmed comes out of the screens real. Make it shine.' },
        { who: 'caption', text: 'The foam Chroma Colossus stands up, as real as the day it was built, and built badly.' },
      ],
    },
    {
      id: 'tag',
      beat: 9,
      art: 'craft-table',
      lines: [
        { who: 'caption', text: 'Later. Two bruised actors split the last doughnut on what is left of Stage 4.' },
        { who: 'priya', text: 'Same time next week?' },
        { who: 'dex', text: 'We were cancelled.' },
        { who: 'priya', text: 'Not any more.' },
      ],
    },
    {
      id: 'stinger',
      beat: 10,
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Evermore tower, the top floor. Royce Myers watches the clip for the ninth time.' },
        { who: 'vance', text: 'Twelve million views before sunrise. Get me Reyes.' },
        { who: 'vance', text: 'Cal. Every fight, live, on Evermore. We pay for the robot, the repairs and the hospital bills. You just have to be watched.' },
      ],
    },
    {
      id: 'next-time',
      beat: 10,
      chapter: 'Next time on',
      art: 'next-time',
      lines: [
        { who: 'announcer', text: 'Next time on Chroma Crew!: "Previously On". Dolly Albright still plays Yellow at birthday parties every Saturday. This Saturday, the party bites back.' },
      ],
    },
  ],
  order: [
    { scene: 'cold-open' },
    { scene: 'threat' },
    {
      phase: 0,
      beat: 3,
      chapter: 'The Greylings',
      intro: [
        { who: 'caption', text: 'Cal is alone, and the suit is tight in places it never used to be.' },
        { who: 'dex', text: 'Twenty years. Fine. Shine out!' },
      ],
    },
    { scene: 'confront' },
    {
      phase: 1,
      beat: 4,
      chapter: 'Solvent',
      intro: [{ who: 'caption', text: 'Solvent feeds on a dull scene. Keep the cameras busy.' }],
    },
    { scene: 'grow' },
    { scene: 'combine' },
    {
      phase: 2,
      beat: 7,
      intro: [
        { who: 'caption', text: "St. Lumen's Hospital is two blocks east. Watch where Solvent looks before you swing." },
        { who: 'priya', text: 'The sword is foam too. It will work once. Maybe.' },
      ],
    },
    { scene: 'tag' },
    { scene: 'stinger' },
    { scene: 'next-time' },
  ],
  arrivals: {
    1: [
      { who: 'priya', text: 'I priced this on the way here. It is a terrible risk.' },
      { who: 'dex', text: 'Then why did you come?' },
      { who: 'priya', text: 'Somebody has to do the maths.' },
    ],
  },
  retake: [
    { who: 'director', text: 'Cut! Going again from the top of the scene.' },
  ],
};
