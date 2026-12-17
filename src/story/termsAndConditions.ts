import type { EpisodeScript } from './types';

/**
 * Episode 4, "Terms and Conditions" (R50, Season 1 on the owner's Story Grid, signed off 12 Dec): emotional
 * twists and reversals. Leon and Ingrid, a platonic working partnership, file the lawsuit against Evermore on
 * the day Rustquill comes to court. Leon has already finished a Greyling; Ingrid's 2006 file names the seat.
 * They argue the whole episode about joining, and join on their own terms: Leon writes Marco's rule into the
 * contract. Five at the table for the first time since 2006.
 */
export const TERMS_AND_CONDITIONS: EpisodeScript = {
  episode: 'terms-and-conditions',
  number: 4,
  title: 'Terms and Conditions',
  speakers: { monster: 'Rustquill', guest: 'Court clerk' },
  scenes: [
    {
      id: 'filing',
      beat: 1,
      art: 'deposition',
      lines: [
        { who: 'caption', text: 'The county courthouse, filing day. Leon Thompson carries two hundred and thirteen sealed settlements in four boxes. Ingrid Lundorf carries the spreadsheet.' },
        { who: 'theo', text: 'Fifteen years.' },
        { who: 'priya', text: 'Sixteen. You keep rounding down.' },
        { who: 'guest', text: 'Mr. Thompson, that is a lot of boxes.' },
        { who: 'theo', text: 'Two hundred and thirteen families. Guess how many of them got a lawyer.' },
      ],
    },
    {
      id: 'steps',
      beat: 2,
      art: 'grey-park',
      lines: [
        { who: 'caption', text: 'On the courthouse steps, grey figures. By the time Ingrid catches up, Leon is standing over a pile of ash, morpher in his fist.' },
        { who: 'theo', text: 'Treat all monsters the same.' },
        { who: 'priya', text: 'Leon. There are five more.' },
      ],
    },
    {
      id: 'court',
      beat: 4,
      art: 'static',
      lines: [
        { who: 'caption', text: 'The courthouse railings rust, bend and knit into a crouched porcupine brute in a rusted knight\'s helm, barbed quills fanned across its back, a violet shard at its belt.' },
        { who: 'monster', text: 'Read me my rights. I dare you.' },
        { who: 'monster', text: 'Back in my day, we took the hit.' },
        { who: 'caption', text: 'Marco, Dolly and Keisha come up the steps with an Evermore camera crew.' },
        { who: 'dex', text: 'Need a hand?' },
        { who: 'theo', text: 'I need a judge.' },
        { who: 'priya', text: 'Leon, the numbers say three of them lose this.' },
        { who: 'theo', text: 'Then you go. I am not working for Evermore\'s cameras.' },
        { who: 'priya', text: 'And I am not doing it if you will not. That is the deal we have.' },
      ],
    },
    {
      id: 'grow',
      beat: 5,
      art: 'grow',
      lines: [
        { who: 'caption', text: 'The violet pulse rolls over the city. Rustquill swells until its quills scrape the courthouse dome.' },
        { who: 'monster', text: 'Order in the court!' },
      ],
    },
    {
      id: 'combine',
      beat: 6,
      art: 'titan-fist',
      lines: [
        { who: 'priya', text: 'The beetle is still in my name. I checked.' },
        { who: 'theo', text: 'Of course you checked.' },
        { who: 'caption', text: 'The water-beetle and the weevil take their own seats for the first time since 2006. Five mechs, five pilots.' },
      ],
    },
    {
      id: 'terms',
      beat: 9,
      chapter: 'The terms',
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Evermore tower, a conference room. Royce Myers\'s contract on the table, five chairs around it.' },
        { who: 'theo', text: 'Clause one: we fight. Clause two: we down them, we never finish them. No ratings bonus for ash. Not for anyone. Not for me.' },
        { who: 'vance', text: 'The audience loves a finish, Mr. Thompson.' },
        { who: 'theo', text: 'The audience is the people in the bleachers, Mr. Myers. Sign it.' },
        { who: 'vance', text: 'Signed.' },
        { who: 'dex', text: 'Five.' },
      ],
    },
    {
      id: 'note',
      beat: 10,
      chapter: 'The note',
      art: 'dark-city',
      lines: [
        { who: 'caption', text: 'Keisha\'s phone. A message from R. She deletes it unread. Another comes at once: "Loopwyrm plays the 2006 finale tomorrow. Front row."' },
      ],
    },
    {
      id: 'next-time',
      beat: 10,
      chapter: 'Next time on',
      art: 'next-time',
      lines: [
        { who: 'announcer', text: 'Next time on Spectrum Five!: "Rerun". All five, one monster, and the one episode nobody ever saw end.' },
      ],
    },
  ],
  order: [
    { scene: 'filing' },
    { scene: 'steps' },
    {
      phase: 0,
      beat: 3,
      chapter: 'The courthouse steps',
      intro: [
        { who: 'priya', text: 'Down them, Leon. Down, not ash. Colorburst!' },
      ],
      firstDown: [
        { who: 'caption', text: 'In the ash Leon left, a ticket stub. Seat C7. Ingrid reads it twice.' },
        { who: 'priya', text: 'I priced C7. Tamika Hollis, sixteen. Eleven thousand dollars. Less than my car.' },
        { who: 'theo', text: 'She swung first.' },
        { who: 'priya', text: 'She was sixteen, Leon.' },
      ],
    },
    { scene: 'court' },
    {
      phase: 1,
      beat: 4,
      chapter: 'Rustquill',
      intro: [
        { who: 'vance', text: 'Every other round it bristles. Stay off its sides, or brace.' },
        { who: 'caption', text: 'Ingrid and Leon are still arguing on the steps.' },
      ],
    },
    { scene: 'grow' },
    { scene: 'combine' },
    {
      phase: 2,
      beat: 7,
      intro: [
        { who: 'caption', text: 'The courthouse is right behind it, and the four boxes are inside.' },
        { who: 'theo', text: 'Not the boxes.' },
      ],
    },
    { scene: 'terms' },
    { scene: 'note' },
    { scene: 'next-time' },
  ],
  arrivals: {
    1: [
      { who: 'priya', text: 'The numbers say three of you lose. I hate the numbers. Colorburst!' },
    ],
    3: [
      { who: 'theo', text: 'Fine. Tamika Hollis. Seat C7. I am writing the contract. Colorburst!' },
    ],
  },
  retake: [{ who: 'caption', text: 'Rewind. Take two.' }],
};
