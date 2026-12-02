import type { EpisodeScript } from './types';

/**
 * Episode 1, "Pilot", on the owner's ten classic beats. R7 rewrite from the
 * owner's commentary (2 Dec): no laugh track and no monsters out of TVs; the
 * Greylings fill the bleachers of a taping with no audience; the morpher
 * worked once, the night of the fire, and was dead until tonight; Ingrid is
 * on set as the stunt's insurance assessor; an unseen violet pulse makes
 * Solvent grow; its shard shoots straight up and nobody sees where it lands;
 * a Greyling's ash leaves a 2006 ticket stub; Royce makes the crew his offer
 * in person (ratings pay for repairs), then speaks alone in the stinger.
 */
export const PILOT: EpisodeScript = {
  episode: 'pilot',
  number: 1,
  title: 'Pilot',
  speakers: { guest: 'Runner' },
  scenes: [
    {
      id: 'cold-open',
      beat: 1,
      art: 'studio',
      lines: [
        { who: 'caption', text: 'Stage 4, the Evermore lot. Evermore is taping a reunion special for a show it cancelled twenty years ago. Cal Reyes, once the Red lead, is doubling for the twenty-three-year-old who plays him now.' },
        { who: 'director', text: 'Reyes! The kid\'s knees are insured. Yours are not. Go.' },
        { who: 'dex', text: 'Story of my life.' },
      ],
    },
    {
      id: 'threat',
      beat: 2,
      art: 'bleachers',
      lines: [
        { who: 'caption', text: 'The reunion has no studio audience booked. The bleachers fill anyway: grey figures with porcelain faces, each face set in one expression, sitting perfectly still.' },
        { who: 'dex', text: 'Who let an audience in?' },
        { who: 'guest', text: 'There isn\'t one.' },
        { who: 'caption', text: 'All at once, they stand.' },
      ],
    },
    {
      id: 'confront',
      beat: 4,
      art: 'laugh-track',
      lines: [
        { who: 'caption', text: 'The last grey figure falls and crumbles to ash. Behind the set, the floor turns soft. A gecko-man hauls itself out of a pool of melting wax, a violet shard glowing at the tip of its tail.' },
        { who: 'monster', text: 'Hold still. You will set beautifully.' },
        { who: 'dex', text: 'Directors have been telling me that for years.' },
      ],
    },
    {
      id: 'grow',
      beat: 5,
      art: 'grow',
      lines: [
        { who: 'caption', text: 'Solvent is losing. Then a violet pulse rolls across the sky from somewhere high above the city. The shard in its tail answers it, and Solvent swells, up past the lighting rig and through the roof.' },
      ],
    },
    {
      id: 'combine',
      beat: 6,
      art: 'titan-prop',
      lines: [
        { who: 'priya', text: 'If the morphers are real, what is in Storage C?' },
        { who: 'dex', text: 'A foam robot.' },
        { who: 'priya', text: 'Was it ever foam?' },
        { who: 'caption', text: 'Both morphers flare. Two shapes tear free of the light, a red mantis and a blue water-beetle, and climb into the old Colossus prop. It stands up on its own.' },
      ],
    },
    {
      id: 'tag',
      beat: 9,
      art: 'craft-table',
      lines: [
        { who: 'caption', text: 'Later. Solvent\'s shard shoots straight up into the night and is gone. Where the grey figures fell, there is only ash, and in the ash, a ticket stub.' },
        { who: 'caption', text: '"Chroma Crew! Series Finale. Live taping, June 2006. Seat F12."' },
        { who: 'priya', text: 'I worked the fire claims that year. My first job. Nobody in those seats was ever found.' },
        { who: 'dex', text: 'We were there. We got out.' },
        { who: 'priya', text: 'They didn\'t.' },
      ],
    },
    {
      id: 'deal',
      beat: 9,
      chapter: 'The offer',
      art: 'studio',
      lines: [
        { who: 'caption', text: 'A town car pulls onto what is left of Stage 4. Royce Myers, Evermore\'s head of content and the show\'s old producer, steps over the rubble in a good coat.' },
        { who: 'vance', text: 'Twenty years, and you two still hit your marks.' },
        { who: 'vance', text: 'Here is my offer. Evermore puts you on live, every fight, every week. The ratings pay for the damage and for whatever that robot needs.' },
        { who: 'dex', text: 'And if we say no?' },
        { who: 'vance', text: 'Then the city watches you on somebody\'s phone, and nobody pays for anything.' },
        { who: 'priya', text: 'He is not wrong about the money.' },
        { who: 'dex', text: 'He never was.' },
      ],
    },
    {
      id: 'stinger',
      beat: 10,
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Evermore tower, the top floor. Royce Myers watches the clip of Cal again. Something small and violet taps against his window. He opens it.' },
        { who: 'vance', text: 'Twenty years of dead air, rotting away, fading from memory, only to return and find him looking like this?' },
        { who: 'vance', text: 'Places, everyone. I want them happy. Confident. I want them feeling like their old selves again. And I want all of them back here, together again, shining bright.' },
      ],
    },
    {
      id: 'next-time',
      beat: 10,
      chapter: 'Next time on',
      art: 'next-time',
      lines: [
        { who: 'announcer', text: 'Next time on Chroma Crew!: Yellow has been working birthday parties for twenty years. This Saturday, the party turns to stone.' },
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
        { who: 'caption', text: 'Cal\'s kit bag. The old morpher has been in a shoebox for twenty years, dead since the night of the fire. It is warm.' },
        { who: 'dex', text: 'You have got to be kidding me. Shine bright!' },
      ],
    },
    { scene: 'confront' },
    {
      phase: 1,
      beat: 4,
      chapter: 'Solvent',
      intro: [{ who: 'caption', text: 'Solvent\'s wax knits it back together whenever the fight goes slack. Keep the pressure on, and play to the cameras.' }],
    },
    { scene: 'grow' },
    { scene: 'combine' },
    {
      phase: 2,
      beat: 7,
      intro: [
        { who: 'caption', text: 'St. Lumen\'s Hospital is two blocks east. Watch where Solvent looks before you swing.' },
        { who: 'priya', text: 'Hospital. East. Do not fall on it.' },
      ],
    },
    { scene: 'tag' },
    { scene: 'deal' },
    { scene: 'stinger' },
    { scene: 'next-time' },
  ],
  arrivals: {
    1: [
      { who: 'caption', text: 'Ingrid Lundorf, Evermore\'s insurance assessor for tonight\'s stunt, comes through the stage door with her own morpher buzzing in her hand.' },
      { who: 'priya', text: 'I am supposed to be assessing your stunt, Cal. Not your funeral.' },
      { who: 'dex', text: 'Then help me lower the premium.' },
    ],
  },
  retake: [{ who: 'caption', text: 'Rewind. Take two.' }],
};
