import type { EpisodeScript } from './types';

/**
 * Episode 3, "Cliffhanger", on the owner's ten classic beats. A placeholder
 * draft: every line is for the owner to rewrite. Leon joins for a cut; Ingrid
 * works out that the monsters grow with the audience (the ratings-feed dial);
 * Keisha is caught on camera at Evermore, and the episode ends on her.
 */
export const CLIFFHANGER: EpisodeScript = {
  episode: 'cliffhanger',
  number: 3,
  title: 'Cliffhanger',
  speakers: { monster: 'Inklash', guest: 'Evermore lawyer' },
  scenes: [
    {
      id: 'deposition',
      beat: 1,
      art: 'deposition',
      lines: [
        { who: 'caption', text: 'Evermore tower, the forty-first floor. Leon Thompson is fifteen years into suing Evermore over royalties, and on his ninth lawyer.' },
        { who: 'guest', text: 'Mr. Thompson, the network owes you nothing. The show was cancelled.' },
        { who: 'theo', text: 'Then why is it on every screen in this building?' },
      ],
    },
    {
      id: 'lobby',
      beat: 2,
      art: 'static',
      lines: [
        { who: 'caption', text: 'Downstairs, every screen in the lobby turns to snow at once. The Greylings walk out of the white noise.' },
        { who: 'caption', text: 'Cal, Ingrid and Dolly arrive with an Evermore camera crew already filming them.' },
        { who: 'sunny', text: 'Is that Leon on the mezzanine?' },
        { who: 'theo', text: 'I am not here. I am billing by the hour.' },
      ],
    },
    {
      id: 'confront',
      beat: 4,
      art: 'static',
      lines: [
        { who: 'caption', text: 'The snow on the screens pulls together into something tall, crackling, and loud enough to make your teeth hurt.' },
        { who: 'monster', text: 'You are watching... You are watching... You are watching...' },
        { who: 'priya', text: 'It is bigger than last week\'s. A lot bigger.' },
      ],
    },
    {
      id: 'maths',
      beat: 5,
      art: 'grow',
      lines: [
        { who: 'caption', text: 'Inklash swells through the atrium roof. Ingrid stares at the live viewer count in the corner of the crew\'s monitor.' },
        { who: 'priya', text: 'Twelve million, the first one was this big. Thirty million, the second one was bigger. Tonight we have more.' },
        { who: 'priya', text: 'They are not coming out of the screens. They are coming out of the audience. The more people watch, the bigger they get.' },
        { who: 'dex', text: 'So the ratings are the monster.' },
      ],
    },
    {
      id: 'combine',
      beat: 6,
      art: 'titan-fist',
      lines: [
        { who: 'theo', text: 'Fine. I am in. Fifteen percent of whatever Evermore pays for this.' },
        { who: 'sunny', text: 'Leon.' },
        { who: 'theo', text: 'Twenty. Have you seen what this robot is made of? I am risking my life.' },
        { who: 'caption', text: 'Back to the garage first, with last week\'s money. Then four of them squeeze into a cockpit built for five.' },
      ],
    },
    {
      id: 'window',
      beat: 9,
      art: 'tower-window',
      lines: [
        { who: 'caption', text: 'After. Leon signs the revenue form on the Colossus\'s knee. Dolly is looking up at the tower.' },
        { who: 'sunny', text: 'Top floor. Is that Keisha?' },
        { who: 'caption', text: 'In Myers\'s window, Keisha Moore, the youngest of the old cast, now an Evermore programming executive, watches the plaza. A camera drone catches her face. Live.' },
      ],
    },
    {
      id: 'office',
      beat: 10,
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Myers\'s office. The overnight numbers are the highest Evermore has ever had.' },
        { who: 'vance', text: 'They are asking who you are, Keisha. Tell them. Tell them you greenlit the broadcasts.' },
        { who: 'bea', text: 'They will hate me.' },
        { who: 'vance', text: 'They will watch you. Next week is the finale. I need you on my side tonight.' },
      ],
    },
    {
      id: 'next-time',
      beat: 10,
      chapter: 'Next time on',
      art: 'next-time',
      lines: [
        { who: 'announcer', text: 'Next time on Chroma Crew!: "Series Finale". All five, for the first time in twenty years. And the monster has seen every episode.' },
      ],
    },
  ],
  order: [
    { scene: 'deposition' },
    { scene: 'lobby' },
    {
      phase: 0,
      beat: 3,
      chapter: 'The lobby',
      intro: [
        { who: 'caption', text: 'Three of them against a lobby full of Greylings. Leon watches from the mezzanine.' },
        { who: 'dex', text: 'Together, then. Shine out!' },
      ],
    },
    { scene: 'confront' },
    {
      phase: 1,
      beat: 4,
      chapter: 'Inklash',
      intro: [
        { who: 'caption', text: 'Every third round, Inklash retunes the suits: each hero gets a new colour, so the mixes change. Read the cards before you mix.' },
        { who: 'caption', text: 'Last week\'s ratings set tonight\'s audience. The bigger the audience, the stronger Inklash, and the more a showy finish pays.' },
      ],
    },
    { scene: 'maths' },
    { scene: 'combine' },
    {
      phase: 2,
      beat: 7,
      intro: [
        { who: 'caption', text: 'Evermore Tower is right behind it. Whatever you think of Myers, there are people inside.' },
        { who: 'theo', text: 'If the tower falls, who signs my cheque?' },
      ],
    },
    { scene: 'window' },
    { scene: 'office' },
    { scene: 'next-time' },
  ],
  arrivals: {
    3: [
      { who: 'theo', text: 'For the record, I am here under protest.' },
      { who: 'dex', text: 'Leon!' },
      { who: 'theo', text: 'And for a cut. We will talk numbers after.' },
    ],
  },
  retake: [{ who: 'director', text: 'Cut! Going again. Someone get that lawyer out of the shot.' }],
};
