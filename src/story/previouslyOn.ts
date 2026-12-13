import type { EpisodeScript } from './types';

/**
 * Episode 2, "Previously On" (R50, Season 1 on the owner's Story Grid, signed off 12 Dec): the story problem.
 * Marco and Keisha alone. The downed Greylings fill a ward at St. Lumen's and do not wake, but they hear;
 * Gargolem rises from the hospital car park; Royce's deal pays for everything if they go on air, and Marco
 * takes it on one condition, on camera: down them, never finish one. Every recruiting call fails. The stinger
 * is Royce's first note to Keisha.
 */
export const PREVIOUSLY_ON: EpisodeScript = {
  episode: 'previously-on',
  number: 2,
  title: 'Previously On',
  speakers: { monster: 'Gargolem', guest: 'Walt' },
  scenes: [
    {
      id: 'ward',
      beat: 1,
      art: 'static',
      lines: [
        { who: 'caption', text: "St. Lumen's Hospital, ward 4 West. Fourteen beds, fourteen porcelain faces, none of them awake. Down the hall, Walt has his leg in a frame." },
        { who: 'guest', text: 'They put me next door to them. All night they hum the theme song.' },
        { who: 'dex', text: 'Sal. It is Marco. From the show.' },
        { who: 'caption', text: "In bed 3, Sal's hand closes on the blanket." },
        { who: 'bea', text: 'They can hear us.' },
      ],
    },
    {
      id: 'airing',
      beat: 2,
      art: 'static',
      lines: [
        { who: 'caption', text: "The humming stops. Fourteen sleepers sit up at once and turn to the TV over the nurses' station, where Evermore is airing the Pilot." },
        { who: 'bea', text: 'Somebody is airing us.' },
      ],
    },
    {
      id: 'carpark',
      beat: 4,
      art: 'recap',
      lines: [
        { who: 'caption', text: "The hospital car park cracks open. A golem of grey stone hauls itself up, a violet shard pulsing in its chest. A pigeon in its gaze turns to stone mid-flight and drops." },
        { who: 'monster', text: 'Stand still. Stand still forever.' },
        { who: 'bea', text: 'Two of us, Marco.' },
        { who: 'dex', text: 'Two is a show.' },
      ],
    },
    {
      id: 'grow',
      beat: 5,
      art: 'grow',
      lines: [
        { who: 'caption', text: "Gargolem staggers. The violet pulse rolls across the sky again, from somewhere high above the city, and the shard in its chest answers. Stone piles on stone until it is looking down at St. Lumen's roof." },
      ],
    },
    {
      id: 'part',
      beat: 6,
      art: 'titan-fist',
      lines: [
        { who: 'dex', text: 'Mantis! And whoever else still answers.' },
        { who: 'caption', text: 'The mantis and the moth come down out of the light. Behind them, the beetle, the firefly and the weevil, flying themselves, three empty seats.' },
        { who: 'bea', text: 'Camera two, stay on the robot. Do not lose the robot.' },
      ],
    },
    {
      id: 'deal',
      beat: 9,
      chapter: 'The deal',
      art: 'deposition',
      lines: [
        { who: 'caption', text: "After. A hospital corridor. Royce Myers came himself, with a contract and a camera crew." },
        { who: 'vance', text: "Evermore pays for the ward, the repairs and Walt's knee. You give me an hour a week, live." },
        { who: 'dex', text: 'One condition. We down them. We never finish one. Say it on camera.' },
        { who: 'vance', text: 'Down, never finished. On camera. Done.' },
      ],
    },
    {
      id: 'calls',
      beat: 9,
      chapter: 'Recruiting',
      art: 'leon-flat',
      lines: [
        { who: 'sunny', text: 'This is Dolly Albright, birthday parties and children\'s entertainment. If this is Marco, no.' },
        { who: 'priya', text: 'I priced your Pilot, Marco. Three walls and a hospital wing. Do not call me again.' },
        { who: 'caption', text: "Leon Thompson's flat, every surface buried in fifteen years of lawsuit against Evermore. He does not ask them to sit down." },
        { who: 'theo', text: 'Fifteen years I have been suing them, and now you work for them.' },
        { who: 'dex', text: 'We work for the sleepers, Leon.' },
        { who: 'theo', text: 'Then let the sleepers pay you.' },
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
      id: 'note',
      beat: 10,
      chapter: 'The note',
      art: 'dark-city',
      lines: [
        { who: 'caption', text: 'Keisha\'s phone, after midnight. A message from R.: "The audience loves a finish. One, next week. You choose who."' },
      ],
    },
    {
      id: 'next-time',
      beat: 10,
      chapter: 'Next time on',
      art: 'next-time',
      lines: [
        { who: 'announcer', text: 'Next time on Spectrum Five!: "Cliffhanger". Dolly has a party to run, and the party has guests nobody invited.' },
      ],
    },
  ],
  order: [
    { scene: 'ward' },
    { scene: 'airing' },
    {
      phase: 0,
      beat: 3,
      chapter: 'Ward 4 West',
      intro: [
        { who: 'dex', text: 'Not the patients. Down them gently. Colorburst!' },
      ],
      firstDown: [
        { who: 'caption', text: 'The one on the floor wears a 2006 Evermore usher\'s vest. "Seats, please," she whispers. "The show is starting."' },
        { who: 'bea', text: 'She is still working the show.' },
      ],
    },
    { scene: 'carpark' },
    {
      phase: 1,
      beat: 4,
      chapter: 'Gargolem',
      intro: [
        { who: 'caption', text: "Every fourth round, Gargolem's stare turns the suits to stone and they crack off. Suit up after it, not before." },
        { who: 'caption', text: 'Its stare keeps what it has already seen: show it fresh mixes and poses, or the broadcast loses its audience.' },
      ],
    },
    { scene: 'grow' },
    { scene: 'part' },
    {
      phase: 2,
      beat: 7,
      intro: [
        { who: 'caption', text: "St. Lumen's is right behind it, and Walt is on the fourth floor. Watch where Gargolem looks before you swing." },
      ],
    },
    { scene: 'deal' },
    { scene: 'calls' },
    { scene: 'trust' },
    { scene: 'note' },
    { scene: 'next-time' },
  ],
  arrivals: {},
  retake: [{ who: 'caption', text: 'Rewind. Take two.' }],
};
