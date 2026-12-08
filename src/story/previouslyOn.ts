import type { EpisodeScript } from './types';

/**
 * Episode 2, "Previously On", on the owner's ten classic beats. R7 rewrite
 * from the owner's commentary (2 Dec): the episode gathers the crew. Dolly
 * morphs at a party when Greylings step out of a park gone grey; Marco and
 * Ingrid arrive with an Evermore camera crew and Keisha, the network's new
 * liaison (her history with Marco starts here); Leon turns them down and goes
 * quiet at a seat number on a ticket stub. No recap jokes, no TV doorway.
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
        { who: 'caption', text: 'Grey figures with porcelain faces step out of the grey, one by one, and walk toward the bouncy castle. One of them stops dead when the birthday kid\'s little brother shouts "Dad?"' },
        { who: 'sunny', text: 'Everyone behind the cake table. Now, please.' },
      ],
    },
    {
      id: 'live',
      beat: 4,
      art: 'recap',
      lines: [
        { who: 'caption', text: 'Marco and Ingrid come through the fire door. Behind them, an Evermore camera crew, and a woman in an Evermore lanyard with a clipboard. A red light comes on. They are live.' },
        { who: 'sunny', text: 'You brought a camera crew to a five-year-old\'s party?' },
        { who: 'dex', text: 'Evermore is paying for the damage.' },
        { who: 'sunny', text: 'Then I want a new bouncy castle.' },
        { who: 'bea', text: 'Network says I am your producer now.' },
        { who: 'dex', text: 'Keisha? Last time I saw you, you were eighteen and stealing my lines.' },
        { who: 'bea', text: 'They were better in my mouth.' },
        { who: 'caption', text: 'The car park cracks open. A golem of grey stone hauls itself up, a violet shard pulsing in its chest. A pigeon in its gaze turns to stone mid-flight and drops.' },
        { who: 'monster', text: 'Stand still. Stand still forever.' },
      ],
    },
    {
      id: 'grow',
      beat: 5,
      art: 'grow',
      lines: [
        { who: 'caption', text: 'Gargolem staggers. The violet pulse rolls across the sky again, from somewhere high above the city, and the shard in its chest answers. Stone piles on stone until it is looking down at Funland\'s roof.' },
      ],
    },
    {
      id: 'part',
      beat: 6,
      art: 'titan-fist',
      lines: [
        { who: 'sunny', text: 'My morpher is doing the thing.' },
        { who: 'priya', text: 'Hold it up.' },
        { who: 'caption', text: 'A yellow firefly tears free of the light, wings sputtering, and joins the mantis and the water-beetle in the car park. The old Colossus stands up around them.' },
        { who: 'bea', text: 'Camera two, stay on the robot. Do not lose the robot.' },
      ],
    },
    {
      id: 'cake',
      beat: 9,
      art: 'party',
      lines: [
        { who: 'caption', text: 'Later. The party hall has three walls left. The ambulances take the Greylings who went down to St. Lumen\'s, to the ward beside Walt\'s. Under the bouncy castle, more ticket stubs. G3. G4. H11.' },
        { who: 'guest', text: 'You are the real Yellow.' },
        { who: 'sunny', text: 'I am Dolly. Yellow is just the suit.' },
      ],
    },
    {
      id: 'leon',
      beat: 9,
      chapter: 'Leon',
      art: 'leon-flat',
      lines: [
        { who: 'caption', text: 'That evening. Leon Thompson\'s flat, every surface buried in fifteen years of lawsuit against Evermore. He does not ask them to sit down.' },
        { who: 'theo', text: 'Fifteen years I have been suing them, and now you work for them.' },
        { who: 'sunny', text: 'We visited Walt. He signed his own brace. He asked about you.' },
        { who: 'theo', text: 'Tell him I hit the one that did it. Twice.' },
        { who: 'sunny', text: 'We work for the kids, Leon.' },
        { who: 'theo', text: 'Then let the kids pay you.' },
        { who: 'caption', text: 'Dolly leaves a ticket stub on his table on the way out. Seat G3. Leon looks at it for a long time after the door closes.' },
      ],
    },
    {
      id: 'trust',
      beat: 10,
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Evermore tower. Royce Myers paces in front of the overnight numbers, talking to a crew nobody else can see. On his desk, a photo of a nine-year-old boy in a 2006 audience lanyard.' },
        { who: 'vance', text: 'Thirty million viewers. Every one of them paying to be held captive, and none of them knows it. So desperate for something entertaining, something to make their meager lives fulfilling.' },
        { who: 'vance', text: 'And who am I to say no to such a loyal audience? Next week, we go bigger. Much bigger.' },
      ],
    },
    {
      id: 'next-time',
      beat: 10,
      chapter: 'Next time on',
      art: 'next-time',
      lines: [
        { who: 'announcer', text: 'Next time on Spectrum Five!: "Cliffhanger". Green wants his money. Pink wants something she will not say. And the ink is spreading.' },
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
        { who: 'caption', text: 'Dolly\'s handbag, under a tray of fairy cakes: the old Yellow morpher. It has not worked since 2006. It is warm.' },
        { who: 'sunny', text: 'Not at a birthday. Fine. Colorburst!' },
      ],
    },
    { scene: 'live' },
    {
      phase: 1,
      beat: 4,
      chapter: 'Gargolem',
      intro: [
        { who: 'caption', text: 'Every fourth round, Gargolem\'s stare turns the suits to stone and they crack off. Suit up after it, not before. Dolly breaks out as herself.' },
        { who: 'caption', text: 'Its stare keeps what it has already seen: show it fresh mixes and poses, or the broadcast loses its audience.' },
      ],
    },
    { scene: 'grow' },
    { scene: 'part' },
    {
      phase: 2,
      beat: 7,
      intro: [
        { who: 'caption', text: 'The kids are still inside Funland. Watch where Gargolem looks before you swing.' },
        { who: 'sunny', text: 'Mind the bouncy castle. It is a rental.' },
      ],
    },
    { scene: 'cake' },
    { scene: 'leon' },
    { scene: 'trust' },
    { scene: 'next-time' },
  ],
  arrivals: {},
  retake: [{ who: 'caption', text: 'Rewind. Take two.' }],
};
