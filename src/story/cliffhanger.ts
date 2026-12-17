import type { EpisodeScript } from './types';

/**
 * Episode 3, "Cliffhanger" (R50, Season 1 on the owner's Story Grid, signed off 12 Dec): escalating conflict.
 * Dolly's birthday party is crashed; she fights the Greylings, then puts the morpher away, and steps back in
 * when Inklash's brush reaches for the birthday girl: her real waking. Three barely survive, and three is not
 * enough. The stinger is Royce alone with Keisha's report, his reflection the mask (the player learns Royce is
 * Achrom here; Keisha does not, until episode 6).
 */
export const CLIFFHANGER: EpisodeScript = {
  episode: 'cliffhanger',
  number: 3,
  title: 'Cliffhanger',
  speakers: { monster: 'Inklash', guest: 'Birthday kid' },
  scenes: [
    {
      id: 'party',
      beat: 1,
      art: 'party',
      lines: [
        { who: 'caption', text: 'Saturday. Funland party hall. Dolores "Dolly" Albright, once the Yellow lead, has played Yellow at four birthdays this weekend, and her knee has opinions about all of them.' },
        { who: 'guest', text: 'Are you the real Yellow?' },
        { who: 'sunny', text: 'Sweetheart, I am the only Yellow you can afford. Cake first, questions after.' },
        { who: 'caption', text: 'Through the window, the park across the road has lost its colour. The grass, the swings, a parked ice-cream van: all of it the grey of wet cement.' },
      ],
    },
    {
      id: 'previously',
      beat: 2,
      art: 'grey-park',
      lines: [
        { who: 'caption', text: 'Grey figures with porcelain faces step out of the grey, one by one, and walk toward the bouncy castle. One of them stops dead.' },
        { who: 'guest', text: 'Dad?' },
        { who: 'sunny', text: 'Everyone behind the cake table. Now, please.' },
      ],
    },
    {
      id: 'live',
      beat: 4,
      art: 'static',
      lines: [
        { who: 'caption', text: 'Marco and Keisha come through the fire door with an Evermore camera crew. A red light comes on. They are live.' },
        { who: 'vance', text: 'Good evening, talent. Faces to camera one.' },
        { who: 'sunny', text: 'You brought a camera crew to a five-year-old\'s party?' },
        { who: 'dex', text: 'Evermore is paying for the damage.' },
        { who: 'sunny', text: 'Then I want a new bouncy castle. And I am done. I did my bit.' },
        { who: 'caption', text: 'The face-paint table runs black. The ink pulls together into a squid-headed figure, its tentacles ending in dripping brushes, a violet shard in its brow. Where a brush touches a child\'s painted cheek, the colour fades.' },
        { who: 'monster', text: 'Such bright little colours. Let me fix them.' },
      ],
    },
    {
      id: 'maths',
      beat: 5,
      art: 'grow',
      lines: [
        { who: 'caption', text: 'The violet pulse comes again, from somewhere high above the city. Inklash swells through Funland\'s roof.' },
        { who: 'sunny', text: 'That thing took the colour out of a five-year-old.' },
        { who: 'dex', text: 'Then we take it back.' },
      ],
    },
    {
      id: 'part',
      beat: 6,
      art: 'titan-fist',
      lines: [
        { who: 'sunny', text: 'My morpher is doing the thing.' },
        { who: 'bea', text: 'Hold it up.' },
        { who: 'caption', text: 'A yellow firefly tears free of the light, wings sputtering, and takes its own seat beside the mantis and the moth. Two seats still fly empty.' },
      ],
    },
    {
      id: 'cake',
      beat: 9,
      art: 'party',
      lines: [
        { who: 'caption', text: 'Later. The party hall has three walls left. The colour has come back into the children\'s faces. On the floor where the Greylings went down, they lie still, breathing, porcelain cheeks to the lino.' },
        { who: 'guest', text: 'You are the real Yellow.' },
        { who: 'sunny', text: 'I am Dolly. Yellow is just the suit.' },
      ],
    },
    {
      id: 'diner',
      beat: 9,
      chapter: 'Three',
      art: 'craft-table',
      lines: [
        { who: 'dex', text: 'Three of us, and we nearly lost a building.' },
        { who: 'sunny', text: 'Three of us were barely enough, Marco. Barely is a bad business model.' },
        { who: 'bea', text: 'Then we need five.' },
        { who: 'dex', text: 'Leon will not. Ingrid will not.' },
        { who: 'sunny', text: 'Leon and Ingrid are working together. Did nobody tell you? He is suing Evermore, and she is his numbers.' },
      ],
    },
    {
      id: 'office',
      beat: 10,
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Evermore tower, the top floor, after midnight. Royce Myers reads a report on his phone, signed K.: "Dolly is in. Three now." A glass dish on the desk holds three violet shards.' },
        { who: 'caption', text: 'The office lights die. In the dark window, Royce Myers\'s reflection is a cracked porcelain mask, and it is smiling.' },
        { who: 'achrom', text: 'Every season needs a betrayal. Pink always was the brightest thing in the room, especially to Marco\'s eyes, and that much hasn\'t changed. That\'s why I cast you, Keisha.' },
      ],
    },
    {
      id: 'next-time',
      beat: 10,
      chapter: 'Next time on',
      art: 'next-time',
      lines: [
        { who: 'announcer', text: 'Next time on Spectrum Five!: "Terms and Conditions". Leon has a lawsuit. Ingrid has the numbers. The monster has quills.' },
      ],
    },
  ],
  order: [
    { scene: 'party' },
    { scene: 'previously' },
    {
      phase: 0,
      beat: 3,
      chapter: 'The party crashers',
      intro: [
        { who: 'caption', text: 'Dolly\'s handbag, under a tray of fairy cakes: the old Yellow morpher. It woke on Stage 4 and has been warm all week.' },
        { who: 'sunny', text: 'Not at a birthday. Fine. Colorburst!' },
      ],
      firstDown: [
        { who: 'caption', text: 'The Greyling on the floor wears a 2006 kids\' club T-shirt.' },
        { who: 'greyling', text: 'Stay in your seats! Stay in your seats!' },
        { who: 'sunny', text: 'I taught them that. I told them to stay.' },
      ],
    },
    { scene: 'live' },
    {
      phase: 1,
      beat: 4,
      chapter: 'Inklash',
      intro: [
        { who: 'caption', text: 'Dolly puts the morpher back in her handbag. Marco and Keisha take Inklash on their own.' },
        { who: 'vance', text: 'Every third round it swaps two of you. Read your cards.' },
      ],
    },
    { scene: 'maths' },
    { scene: 'part' },
    {
      phase: 2,
      beat: 7,
      intro: [
        { who: 'caption', text: 'Funland is right behind it, and the kids are still inside.' },
        { who: 'sunny', text: 'Mind the bouncy castle. It is a rental.' },
      ],
    },
    { scene: 'cake' },
    { scene: 'diner' },
    { scene: 'office' },
    { scene: 'next-time' },
  ],
  arrivals: {
    2: [
      { who: 'caption', text: 'A brush reaches for the birthday girl. Dolly steps in front of it with nothing but a paper plate.' },
      { who: 'sunny', text: 'Not the birthday girl. Colorburst!' },
    ],
  },
  retake: [{ who: 'caption', text: 'Rewind. Take two.' }],
};
