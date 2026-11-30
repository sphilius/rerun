import type { EpisodeScript } from './types';

/**
 * Episode 3, "Cliffhanger", on the owner's ten classic beats. A placeholder
 * draft: every line is for the owner to rewrite. Theo joins for a cut; Priya
 * works out that the monsters grow with the audience (the ratings-feed dial);
 * Bea is caught on camera at Halcyon, and the episode ends on her.
 */
export const CLIFFHANGER: EpisodeScript = {
  episode: 'cliffhanger',
  number: 3,
  title: 'Cliffhanger',
  speakers: { monster: 'Static', guest: 'Halcyon lawyer' },
  scenes: [
    {
      id: 'deposition',
      beat: 1,
      art: 'deposition',
      lines: [
        { who: 'caption', text: 'Halcyon tower, the forty-first floor. Theo Park is fifteen years into suing Halcyon over royalties, and on his ninth lawyer.' },
        { who: 'guest', text: 'Mr. Park, the network owes you nothing. The show was cancelled.' },
        { who: 'theo', text: 'Then why is it on every screen in this building?' },
      ],
    },
    {
      id: 'lobby',
      beat: 2,
      art: 'static',
      lines: [
        { who: 'caption', text: 'Downstairs, every screen in the lobby turns to snow at once. The Extras walk out of the white noise.' },
        { who: 'caption', text: 'Dex, Priya and Sunny arrive with a Halcyon camera crew already filming them.' },
        { who: 'sunny', text: 'Is that Theo on the mezzanine?' },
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
        { who: 'caption', text: 'Static swells through the atrium roof. Priya stares at the live viewer count in the corner of the crew\'s monitor.' },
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
        { who: 'theo', text: 'Fine. I am in. Fifteen percent of whatever Halcyon pays for this.' },
        { who: 'sunny', text: 'Theo.' },
        { who: 'theo', text: 'Twenty. Have you seen what this robot is made of? I am risking my life.' },
        { who: 'caption', text: 'Back to the garage first, with last week\'s money. Then four of them squeeze into a cockpit built for five.' },
      ],
    },
    {
      id: 'window',
      beat: 9,
      art: 'tower-window',
      lines: [
        { who: 'caption', text: 'After. Theo signs the revenue form on the Titan\'s knee. Sunny is looking up at the tower.' },
        { who: 'sunny', text: 'Top floor. Is that Bea?' },
        { who: 'caption', text: 'In Vance\'s window, Bea Lindqvist, the youngest of the old cast, now a Halcyon programming executive, watches the plaza. A camera drone catches her face. Live.' },
      ],
    },
    {
      id: 'office',
      beat: 10,
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Vance\'s office. The overnight numbers are the highest Halcyon has ever had.' },
        { who: 'vance', text: 'They are asking who you are, Bea. Tell them. Tell them you greenlit the broadcasts.' },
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
        { who: 'announcer', text: 'Next time on Prism Squad!: "Series Finale". All five, for the first time in twenty years. And the monster has seen every episode.' },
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
        { who: 'caption', text: 'Three of them against a lobby full of Extras. Theo watches from the mezzanine.' },
        { who: 'dex', text: 'Together, then. Refract!' },
      ],
    },
    { scene: 'confront' },
    {
      phase: 1,
      beat: 4,
      chapter: 'Static',
      intro: [
        { who: 'caption', text: 'Every third round, Static retunes the suits: each hero gets a new colour, so the mixes change. Read the cards before you mix.' },
        { who: 'caption', text: 'Last week\'s ratings set tonight\'s audience. The bigger the audience, the stronger Static, and the more a showy finish pays.' },
      ],
    },
    { scene: 'maths' },
    { scene: 'combine' },
    {
      phase: 2,
      beat: 7,
      intro: [
        { who: 'caption', text: 'Halcyon Tower is right behind it. Whatever you think of Vance, there are people inside.' },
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
      { who: 'dex', text: 'Theo!' },
      { who: 'theo', text: 'And for a cut. We will talk numbers after.' },
    ],
  },
  retake: [{ who: 'director', text: 'Cut! Going again. Someone get that lawyer out of the shot.' }],
};
