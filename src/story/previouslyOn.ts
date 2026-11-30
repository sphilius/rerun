import type { EpisodeScript } from './types';

/**
 * Episode 2, "Previously On", on the owner's ten classic beats. A placeholder
 * draft: every line is for the owner to rewrite. Dolly joins; Evermore's first
 * live broadcast; the ratings buy the Colossus its first real part.
 */
export const PREVIOUSLY_ON: EpisodeScript = {
  episode: 'previously-on',
  number: 2,
  title: 'Previously On',
  speakers: { monster: 'Gargolem', guest: 'Birthday kid' },
  scenes: [
    {
      id: 'party',
      beat: 1,
      art: 'party',
      lines: [
        { who: 'caption', text: 'Saturday. Funland party hall. Dolores "Dolly" Albright has played Yellow at four birthdays this weekend, and her knee has opinions about all of them.' },
        { who: 'guest', text: 'Are you the real Yellow?' },
        { who: 'sunny', text: 'I am the only Yellow, sweetheart. Cake first, questions after.' },
        { who: 'caption', text: 'Somebody puts Chroma Crew! on the hall TV for the kids. It is the Pilot, the one from last week. Twelve million people have seen it now.' },
      ],
    },
    {
      id: 'previously',
      beat: 2,
      art: 'previously',
      lines: [
        { who: 'announcer', text: '"Previously on Chroma Crew!"' },
        { who: 'caption', text: 'The TV plays a recap of an episode nobody ever filmed. The Greylings step out of it, into the bouncy castle.' },
        { who: 'sunny', text: 'Everyone behind the cake table. Now, please.' },
      ],
    },
    {
      id: 'live',
      beat: 4,
      art: 'recap',
      lines: [
        { who: 'caption', text: 'Cal and Ingrid burst in, and behind them, an Evermore camera crew. A red light comes on. They are live.' },
        { who: 'dex', text: 'Dolly! You still have the morpher?' },
        { who: 'sunny', text: 'I use it as a cake slice. It is very sharp.' },
        { who: 'caption', text: 'The TV static folds into a shape: a monster made of clip-show cuts, talking in other people\'s old lines.' },
        { who: 'monster', text: 'Previously, on Chroma Crew!: you lost.' },
      ],
    },
    {
      id: 'grow',
      beat: 5,
      art: 'grow',
      lines: [
        { who: 'caption', text: 'The live chat scrolls too fast to read. Gargolem copies itself bigger, and bigger, until it is looking down at Funland\'s roof.' },
      ],
    },
    {
      id: 'part',
      beat: 6,
      art: 'titan-fist',
      lines: [
        { who: 'priya', text: 'Evermore wired us money this morning. Last week\'s ratings.' },
        { who: 'dex', text: 'And?' },
        { who: 'priya', text: 'And the Colossus is still foam. There is a steel catalogue, a stunt yard, and a bouncy castle out back. Spend it.' },
        { who: 'caption', text: 'The Funland car park becomes a garage. Dolly climbs into the cockpit, very nervous, while the others pick what to bolt on.' },
      ],
    },
    {
      id: 'cake',
      beat: 9,
      art: 'party',
      lines: [
        { who: 'caption', text: 'Later. The party hall has three walls left. The birthday kid has frosting on the morpher.' },
        { who: 'guest', text: 'You are the real Yellow.' },
        { who: 'sunny', text: 'I am Dolly. Yellow is just the suit.' },
      ],
    },
    {
      id: 'trust',
      beat: 10,
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Evermore tower. Royce Myers has the overnight numbers on every screen in his office.' },
        { who: 'vance', text: 'Thirty million. The city watched us save a birthday party.' },
        { who: 'vance', text: 'People sleep better when they can see the heroes. Book the next one. Prime time.' },
      ],
    },
    {
      id: 'next-time',
      beat: 10,
      chapter: 'Next time on',
      art: 'next-time',
      lines: [
        { who: 'announcer', text: 'Next time on Chroma Crew!: "Cliffhanger". Leon Thompson will come back for a cut of the money. Someone at Evermore is caught on camera. And the static is getting louder.' },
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
        { who: 'caption', text: 'Dolly is alone with the Greylings, a bad knee and a morpher covered in icing.' },
        { who: 'sunny', text: 'Fine. For the kids. Shine out!' },
      ],
    },
    { scene: 'live' },
    {
      phase: 1,
      beat: 4,
      chapter: 'Gargolem',
      intro: [
        { who: 'caption', text: 'Every fourth round, Gargolem cuts to "Previously on..." and every suit comes off. Suit up after it, not before.' },
        { who: 'priya', text: 'It only replays what it saw. Give it combos and poses, or the viewers change the channel.' },
      ],
    },
    { scene: 'grow' },
    { scene: 'part' },
    {
      phase: 2,
      beat: 7,
      intro: [
        { who: 'caption', text: 'The kids are still inside Funland. Watch where Gargolem looks before you swing.' },
        { who: 'sunny', text: 'Whatever we bolted on, let us make it count.' },
      ],
    },
    { scene: 'cake' },
    { scene: 'trust' },
    { scene: 'next-time' },
  ],
  arrivals: {},
  retake: [{ who: 'director', text: 'Cut! Going again. Somebody fix the bouncy castle.' }],
};
