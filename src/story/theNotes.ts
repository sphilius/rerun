import type { EpisodeScript } from './types';

/**
 * Episode 6, "The Notes" (R50, Season 1 on the owner's Story Grid, signed off 12 Dec): the catastrophic dark
 * night. Royce wants the other four morphers, and Lisa is the price. Inklash's swap shows Keisha's core is
 * violet: hers is the one morpher that never woke on a step between. She confesses, sister and all, and walks
 * to Royce, who takes off the face. Lisa was never coming home. No giant fight: the episode ends on the split.
 */
export const THE_NOTES: EpisodeScript = {
  episode: 'the-notes',
  number: 6,
  title: 'The Notes',
  speakers: { monster: 'Inklash', guest: 'Diner cook' },
  scenes: [
    {
      id: 'price',
      beat: 1,
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Evermore tower, the top floor. Keisha stands at Royce Myers\'s desk. The glass dish holds four violet shards now.' },
        { who: 'vance', text: 'You want your sister back, Keisha. I want my son. One more episode, and we both get what we were promised.' },
        { who: 'bea', text: 'They are people, Royce. All of them.' },
        { who: 'vance', text: 'Then bring me the other four morphers, and one of those people comes home. Front row, seat A1.' },
      ],
    },
    {
      id: 'diner',
      beat: 2,
      art: 'craft-table',
      lines: [
        { who: 'caption', text: 'Sunday, the diner on Fifth. The five of them in a booth, for once not on camera. Greylings walk in through the kitchen, too neatly, like extras who were told where to stand.' },
        { who: 'guest', text: 'Not again. Not on a Sunday.' },
        { who: 'priya', text: 'They are walking to marks.' },
        { who: 'theo', text: 'Somebody booked this.' },
      ],
    },
    {
      id: 'ink',
      beat: 4,
      art: 'static',
      lines: [
        { who: 'caption', text: 'The diner\'s TV bleeds black ink. Inklash pours out of it, brushes first.' },
        { who: 'monster', text: 'Back again, my bright little colours. Let me show them what you really are.' },
        { who: 'theo', text: 'Keisha. Tell me about that handwriting.' },
        { who: 'dex', text: 'After, Leon.' },
      ],
    },
    {
      id: 'core',
      beat: 9,
      chapter: 'The core',
      art: 'static',
      lines: [
        { who: 'caption', text: 'Inklash\'s last brush catches Keisha before it dissolves. For a second her suit\'s core shows through. Not pink. Violet, the colour of the shards in Royce\'s dish.' },
        { who: 'priya', text: 'Every morpher woke when its holder stepped in front of somebody. Hers was already awake.' },
        { who: 'theo', text: 'Since when, Keisha?' },
        { who: 'bea', text: 'Since a week before the Pilot. Royce asked for it for the promo shoot. He gave it back awake.' },
        { who: 'dex', text: 'And the notes?' },
        { who: 'bea', text: 'Every week. Who downs, who finishes, who joins. He has Lisa. My sister. I left her in seat A1 in 2006. He said one more episode.' },
        { who: 'priya', text: 'And we kept them. Every one he asked us to finish, we finished, on camera.', notes: 'kept' },
        { who: 'priya', text: 'Most weeks we never did what the notes said. So he stopped asking us, and started asking you.', notes: 'ignored' },
        { who: 'theo', text: 'You sold us for one seat.' },
        { who: 'bea', text: 'I would sell you for her. I am sorry, Marco. I would.' },
        { who: 'caption', text: 'Marco does not argue. Leon holds out his hand for the morpher. Keisha keeps it, and walks out.' },
      ],
    },
    {
      id: 'mask',
      beat: 10,
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Evermore tower, the top floor. Keisha puts the pink morpher on Royce\'s desk.' },
        { who: 'bea', text: 'Mine. The others will not come. Where is Lisa?' },
        { who: 'caption', text: 'Royce Myers lifts his hands to his face and takes it off. Under it, the cracked porcelain mask.' },
        { who: 'achrom', text: 'Every season needs a betrayal. Pink always was the brightest thing in the room, especially to Marco\'s eyes, and that much hasn\'t changed. That\'s why I cast you, Keisha.' },
        { who: 'achrom', text: 'Lisa? Front row. Right where you left her.' },
        { who: 'caption', text: 'The glass dish takes her morpher\'s shard. Five now, nearly whole.' },
      ],
    },
    {
      id: 'next-time',
      beat: 10,
      chapter: 'Next time on',
      art: 'next-time',
      lines: [
        { who: 'announcer', text: 'Next time on Spectrum Five!: "Master Tape". Four of them, one vault, and the tape that started it all.' },
      ],
    },
  ],
  order: [
    { scene: 'price' },
    { scene: 'diner' },
    {
      phase: 0,
      beat: 3,
      chapter: 'The diner',
      intro: [
        { who: 'dex', text: 'Not the cook. Down them, all of them. Colorburst!' },
      ],
      firstDown: [
        { who: 'caption', text: 'The downed Greyling holds a page: tonight\'s call sheet, with notes in the margin in a neat hand. "Diner, Sunday. All five. Keep it clean."' },
        { who: 'theo', text: 'That is Keisha\'s writing.' },
      ],
    },
    { scene: 'ink' },
    {
      phase: 1,
      beat: 4,
      chapter: 'Inklash',
      intro: [
        { who: 'vance', text: 'Every third round. You know the drill.' },
        { who: 'caption', text: 'Inklash again. Every third round its brushes swap two suits\' colours, and for a second you see each suit\'s core.' },
      ],
    },
    { scene: 'core' },
    { scene: 'mask' },
    { scene: 'next-time' },
  ],
  arrivals: {},
  retake: [{ who: 'caption', text: 'Rewind. Take two.' }],
};
