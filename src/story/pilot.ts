import type { EpisodeScript } from './types';

/**
 * Episode 1, "Pilot", on the owner's ten classic beats. R7 rewrite from the
 * owner's commentary (2 Dec): no laugh track and no monsters out of TVs; the
 * Greylings fill the bleachers of a taping with no audience; the morpher
 * worked once, the night of the fire, and was dead until tonight; Ingrid is
 * on set as the stunt's insurance assessor; an unseen violet pulse makes
 * Solvent grow; its shard shoots straight up and nobody sees where it lands;
 * Royce makes the crew his offer in person (ratings pay for repairs), then
 * speaks alone in the stinger.
 * R39 (owner, 8 Dec): the player learns here that the Greylings are the 2006
 * audience. Leon is on set to serve Royce papers and takes the hard line;
 * Marco knows a face in the bleachers (Sal, the 2006 warm-up man); a Greyling
 * breaks Walt the night guard's knee and every mask turns to the camera's
 * tally light; the first fight teaches down versus finish; the downed go to
 * St. Lumen's grey and breathing; the crew argues over what the victims know.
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
        { who: 'caption', text: 'Stage 4, the Evermore lot. Evermore is taping a reunion special for a show it cancelled twenty years ago. Marco Reyes, once the Red lead, is doubling for the twenty-three-year-old who plays him now.' },
        { who: 'director', text: 'Reyes! The kid\'s knees are insured. Yours are not. Go.' },
        { who: 'dex', text: 'Story of my life.' },
        { who: 'caption', text: 'Leon Thompson, once the Green, is here too, out of costume, with fifteen years of lawsuit and a process server\'s envelope for Royce Myers.' },
        { who: 'theo', text: 'He can dodge my lawyers. He cannot dodge his own reunion.' },
      ],
    },
    {
      id: 'threat',
      beat: 2,
      art: 'bleachers',
      lines: [
        { who: 'caption', text: 'The reunion has no studio audience booked. The bleachers fill anyway: grey figures with porcelain faces, each face set in one expression, sitting perfectly still.' },
        { who: 'dex', text: 'Who let an audience in?' },
        { who: 'guest', text: 'There isn\'t one. Nobody\'s booked. I\'ll clear them.' },
        { who: 'caption', text: 'Third row. One grey figure still wears a 2006 crew headset and a floor manager\'s lanyard.' },
        { who: 'dex', text: 'That\'s Sal. Sal did the warm-up. Sal died in the fire.' },
        { who: 'theo', text: 'Then who is sitting in his seat?' },
        { who: 'guest', text: 'Folks, this is a closed set. Single file, nice and easy.' },
        { who: 'caption', text: 'A Greyling with a laughing face stands, takes Walt\'s flashlight, and swings it through his knee. Then it keeps going. Walt goes down under three of them. The laughing face never changes.' },
        { who: 'caption', text: 'Camera 2 keeps rolling, the shot jittering in the operator\'s hands. Every porcelain head turns, at once, to its red tally light.' },
        { who: 'director', text: 'Keep rolling! Keep rolling!' },
        { who: 'theo', text: 'Somebody call an ambulance! Now!' },
      ],
    },
    {
      id: 'confront',
      beat: 4,
      art: 'laugh-track',
      lines: [
        { who: 'caption', text: 'The last grey figure goes down. Behind the set, the floor turns soft. A gecko-man hauls itself out of a pool of melting wax, a violet shard glowing at the tip of its tail.' },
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
        { who: 'caption', text: 'Later. Solvent\'s shard shoots straight up into the night and is gone. Paramedics carry Walt out, and behind him the Greylings who went down: grey, still, breathing, bound for St. Lumen\'s. One drops a ticket stub.' },
        { who: 'caption', text: '"Spectrum Five! Series Finale. Live taping, June 2006. Seat F12."' },
        { who: 'priya', text: 'I worked the fire claims that year. My first job. Nobody in those seats was ever found.' },
        { who: 'dex', text: 'The one I put down asked if the show was over.' },
        { who: 'theo', text: 'The one that got Walt was laughing. I don\'t care what they ask. It swings, I swing.' },
        { who: 'priya', text: 'So they can hear us.' },
        { who: 'dex', text: 'Or they can hear 2006. "Is the show over" is what you ask at a taping.' },
        { who: 'priya', text: 'Then two possibilities. They are asleep in there, and tonight was a dream about a taping that never ended. Or they are awake, and the faces just don\'t move.' },
        { who: 'dex', text: 'Every face stuck on one feeling. Laughing. Scared. Bored.' },
        { who: 'priya', text: 'Whatever each of them felt when the lights went out.' },
        { who: 'theo', text: 'Walt\'s knee doesn\'t care what year they think it is. Treat all monsters the same, or we all end up in those bleachers.' },
        { who: 'dex', text: 'Then here is the rule. We put them down. We don\'t finish them. Not one.' },
        { who: 'priya', text: 'They hit hard, Marco. Every swing we hold back lands on us. That is not a feeling. That is arithmetic.' },
        { who: 'dex', text: 'Then I\'ll pay it.' },
        { who: 'priya', text: 'F12. I priced this claim, my first week. I gave her family a number. And she is in that ambulance.' },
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
        { who: 'theo', text: 'Royce. You\'ve been served.' },
        { who: 'vance', text: 'Leon. Still angry. Good. Angry rates.' },
        { who: 'vance', text: 'Here is my offer. Evermore puts you on live, every fight, every week. The ratings pay for the damage and for whatever that robot needs.' },
        { who: 'vance', text: 'One note. The audience loves a finish.' },
        { who: 'dex', text: 'They are the audience.' },
        { who: 'vance', text: 'Then they\'ll understand.' },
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
        { who: 'caption', text: 'Evermore tower, the top floor. Royce Myers watches the clip of Marco again. Something small and violet taps against his window. He opens it.' },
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
        { who: 'announcer', text: 'Next time on Spectrum Five!: Yellow has been working birthday parties for twenty years. This Saturday, the party turns to stone.' },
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
        { who: 'caption', text: 'All at once, they stand. In Marco\'s kit bag, the old morpher, twenty years in a shoebox and dead since the night of the fire, is warm.' },
        { who: 'dex', text: 'You have got to be kidding me. Colorburst!' },
        { who: 'caption', text: 'They are people. Knock a Greyling down and leave it, and that person can come home. Strike one that is already down and the cameras get their finish, and that person is ash.' },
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
      { who: 'priya', text: 'I am supposed to be assessing your stunt, Marco. Not your funeral.' },
      { who: 'dex', text: 'Then help me lower the premium.' },
    ],
  },
  retake: [{ who: 'caption', text: 'Rewind. Take two.' }],
};
