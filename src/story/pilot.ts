import type { EpisodeScript } from './types';

/**
 * Episode 1, "Pilot", on the owner's ten classic beats. R7 rewrite from the
 * owner's commentary (2 Dec): no laugh track and no monsters out of TVs; the
 * Greylings fill the bleachers of a taping with no audience; the morphers
 * worked once, the night of the fire, and were dead until tonight; an unseen
 * violet pulse makes Solvent grow; its shard shoots straight up and nobody
 * sees where it lands; Royce makes his offer in person, then speaks alone in
 * the stinger.
 * R50, Season v2 (owner, 8 Dec): a reunion taping for Marco, Dolly, Keisha
 * and Ingrid; Leon crashes it to serve Royce papers. A Greyling breaks Walt
 * the night guard's knee and every mask turns to the camera's tally light.
 * Only Marco's and Keisha's morphers wake for the Greylings (Keisha already
 * works for Royce); the first Greyling downed is Sal, the 2006 warm-up man,
 * and teaches down versus finish. Ingrid, Dolly and Leon get their powers
 * back during Solvent, all five mechs combine, and after the fight the crew
 * argues over what the Greylings know; Dolly, Ingrid and Leon walk away.
 * R15's budget holds: 8 lines before the first fight.
 */
export const PILOT: EpisodeScript = {
  episode: 'pilot',
  number: 1,
  title: 'Pilot',
  speakers: { guest: 'Walt' },
  scenes: [
    {
      id: 'cold-open',
      beat: 1,
      art: 'studio',
      lines: [
        { who: 'director', text: 'Reyes! The kid\'s knees are insured. Yours are not. Go.' },
        { who: 'dex', text: 'Story of my life.' },
      ],
    },
    {
      id: 'threat',
      beat: 2,
      art: 'bleachers',
      lines: [
        { who: 'caption', text: 'Stage 4. Evermore is taping a reunion special for a show it cancelled twenty years ago. The bleachers fill anyway: grey figures with porcelain faces, each face set in one expression, perfectly still.' },
        { who: 'bea', text: 'Nobody booked an audience tonight.' },
        { who: 'guest', text: 'Folks, this is a closed set. Single file, nice and easy.' },
        { who: 'caption', text: 'A Greyling with a laughing face takes Walt\'s flashlight and swings it through his knee. Walt goes down under three of them. Camera 2 keeps rolling, and every porcelain head turns, at once, to its red tally light.' },
      ],
    },
    {
      id: 'confront',
      beat: 4,
      art: 'laugh-track',
      lines: [
        { who: 'theo', text: 'Somebody call an ambulance! Now!' },
        { who: 'caption', text: 'Leon Thompson, once the Green, came tonight to serve Royce Myers papers. He is holding Walt\'s head off the floor. Dolly Albright, once the Yellow, is on the phone. Ingrid Lundorf, Evermore\'s insurance assessor for the stunt, is writing it all down.' },
        { who: 'dex', text: 'Keisha? Last time I saw you, you were eighteen and stealing my lines.' },
        { who: 'bea', text: 'They were better in my mouth.' },
        { who: 'caption', text: 'Behind the set, the floor turns soft. A gecko-man hauls itself out of a pool of melting wax, a violet shard glowing at the tip of its tail.' },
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
        { who: 'priya', text: 'St. Lumen\'s is two blocks east.' },
        { who: 'theo', text: 'That\'s where they took Walt.' },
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
        { who: 'caption', text: 'All five morphers flare. A red mantis, a blue water-beetle, a yellow firefly, a green weevil and a pink moth tear free of the light and climb into the old Colossus prop. It stands up on its own.' },
        { who: 'sunny', text: 'I am not getting in that.' },
        { who: 'theo', text: 'It\'s already got your seat warm.' },
      ],
    },
    {
      id: 'tag',
      beat: 9,
      art: 'craft-table',
      lines: [
        { who: 'caption', text: 'Later. Solvent\'s shard shoots straight up into the night and is gone. Paramedics carry the downed Greylings out behind Walt: grey, still, breathing, bound for St. Lumen\'s. One of them drops a ticket stub. Seat F12.' },
        { who: 'priya', text: 'I worked the fire claims that year. My first week. I priced this seat. I gave her family a number.' },
        { who: 'dex', text: 'Sal asked me if the show was over.' },
        { who: 'theo', text: 'And the one with the laughing face broke Walt\'s knee. I don\'t care what they ask. It swings, I swing.' },
        { who: 'sunny', text: 'They\'re still in there, Leon. Every face is stuck on whatever they felt when the lights went out.' },
        { who: 'theo', text: 'Or there\'s nobody home, and you\'re writing them a story so you can sleep. Treat all monsters the same, or we all end up in those bleachers.' },
        { who: 'priya', text: 'Every swing we hold back lands on us. That is not a feeling. That is arithmetic.' },
        { who: 'dex', text: 'Then we pay it. Down, not finished. Not one.' },
        { who: 'bea', text: 'Whatever you decide, don\'t argue about it on a live set.' },
        { who: 'sunny', text: 'I have a knee and a mortgage, Marco.' },
        { who: 'priya', text: 'One lucky night is not a business model.' },
        { who: 'theo', text: 'And I don\'t work for Evermore\'s cameras.' },
        { who: 'caption', text: 'Marco and Keisha, alone among five chairs.' },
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
        { who: 'vance', text: 'One note. The audience loves a finish.' },
        { who: 'dex', text: 'They are the audience.' },
        { who: 'vance', text: 'Then they\'ll understand.' },
        { who: 'dex', text: 'And if we say no?' },
        { who: 'vance', text: 'Then the city watches you on somebody\'s phone, and nobody pays for anything.' },
        { who: 'bea', text: 'He is not wrong about the money.' },
        { who: 'dex', text: 'He never was.' },
      ],
    },
    {
      id: 'stinger',
      beat: 10,
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Evermore tower, the top floor. Royce Myers watches the clip of Marco again. His phone lights up, a message from K.: "They took it." Something small and violet taps against his window. He opens it.' },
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
        { who: 'announcer', text: 'Next time on Spectrum Five!: fourteen sleepers at St. Lumen\'s, and something in the car park that turns whatever it sees to stone.' },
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
        { who: 'bea', text: 'Marco. Your bag is glowing.' },
        { who: 'dex', text: 'So is yours. Colorburst!' },
      ],
      firstDown: [
        { who: 'caption', text: 'The first Greyling down goes still. Colour seeps back into a 2006 crew T-shirt and a floor manager\'s lanyard. A small voice behind the porcelain: "Is the show over? Can I go home now?"' },
        { who: 'dex', text: 'Sal? Sal did the warm-up. Sal died in the fire.' },
        { who: 'dex', text: 'They\'re people, Keisha. Put them down and leave them. Hit one that\'s already down, and it\'s ash.' },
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
      intro: [{ who: 'priya', text: 'Hospital. East. Do not fall on it.' }],
    },
    { scene: 'tag' },
    { scene: 'deal' },
    { scene: 'stinger' },
    { scene: 'next-time' },
  ],
  arrivals: {
    1: [
      { who: 'caption', text: 'Ingrid\'s morpher wakes in her clipboard case.' },
      { who: 'priya', text: 'I am supposed to be assessing your stunt, Marco. Not your funeral.' },
      { who: 'dex', text: 'Then help me lower the premium.' },
    ],
    2: [{ who: 'sunny', text: 'Twenty years of birthday parties. I have handled worse. Colorburst!' }],
    3: [{ who: 'theo', text: 'Fine. Treat all monsters the same. Colorburst!' }],
  },
  retake: [{ who: 'caption', text: 'Rewind. Take two.' }],
};
