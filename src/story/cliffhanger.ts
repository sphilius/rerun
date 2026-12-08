import type { EpisodeScript } from './types';

/**
 * Episode 3, "Cliffhanger", on the owner's ten classic beats. R7 rewrite
 * from the owner's commentary (2 Dec): the crew under strain. Leon joins for
 * a cut; Inklash's brush tentacles swap the crew's colours; Keisha keeps
 * taking Royce's calls and Marco defends her; the crew works out who the
 * Greylings are from evidence (ticket stubs against Leon's sealed
 * settlements); the episode ends on Keisha in Royce's office when the mask
 * shows in the glass and Achrom speaks to her face.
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
        { who: 'caption', text: 'Evermore tower, the forty-first floor. Leon Thompson is fifteen years into suing Evermore over royalties, and on his ninth lawyer. In his file, between the royalty statements: a ticket stub. Seat G3.' },
        { who: 'guest', text: 'Mr. Thompson, the network owes you nothing. The show was cancelled, and the 2006 settlements are sealed.' },
        { who: 'theo', text: 'Sealed. Two hundred and thirteen of them, and your last lawyer sent me the lot by mistake. Want to guess what seat G3 got paid?' },
      ],
    },
    {
      id: 'lobby',
      beat: 2,
      art: 'static',
      lines: [
        { who: 'caption', text: 'Downstairs, every screen in the lobby bleeds black ink at once. The Greylings wade out of it.' },
        { who: 'caption', text: 'Marco, Ingrid and Dolly arrive with an Evermore camera crew already filming them. Keisha is on the phone, again.' },
        { who: 'sunny', text: 'Is that Leon on the mezzanine?' },
        { who: 'theo', text: 'Do not wave. I am on the clock, and you are not my client.' },
      ],
    },
    {
      id: 'confront',
      beat: 4,
      art: 'static',
      lines: [
        { who: 'caption', text: 'The ink pulls together into a squid-headed figure, its tentacles ending in dripping brushes, a violet shard set in the middle of its brow. Where a brush touches, the colour fades.' },
        { who: 'monster', text: 'Such bright little colours. Let me fix them.' },
        { who: 'priya', text: 'Stay out of reach of the brushes.' },
      ],
    },
    {
      id: 'maths',
      beat: 5,
      art: 'grow',
      lines: [
        { who: 'caption', text: 'The violet pulse comes again, from somewhere high above the city. Inklash swells through the atrium roof.' },
        { who: 'theo', text: 'Your producer\'s phone has not stopped ringing since we got here.' },
        { who: 'dex', text: 'She is on our side.' },
        { who: 'theo', text: 'Whose side is she on at three in the morning?' },
      ],
    },
    {
      id: 'combine',
      beat: 6,
      art: 'titan-fist',
      lines: [
        { who: 'theo', text: 'About that cut. Fifteen percent of whatever Evermore pays for this.' },
        { who: 'sunny', text: 'Leon.' },
        { who: 'theo', text: 'Twenty. Have you seen what that robot is made of?' },
        { who: 'caption', text: 'A green weevil digs itself out of the lobby floor, drill first, and locks on with the others. Four mechs, and a cockpit with an empty fifth seat.' },
      ],
    },
    {
      id: 'window',
      beat: 9,
      art: 'evidence',
      lines: [
        { who: 'caption', text: 'After. Leon\'s flat. The sealed settlements are spread across the floor. The crew lays the ticket stubs beside them, one by one.' },
        { who: 'theo', text: 'F12. G3. G4. H11. Every seat a settlement. They paid every family to stop asking.' },
        { who: 'priya', text: 'Two hundred and thirteen seats.' },
        { who: 'sunny', text: 'Evermore knew. Twenty years, and they knew exactly where to send the cheques.' },
        { who: 'theo', text: 'G3 was my cousin\'s seat. And I stood in Stage 4 and said treat them all the same.' },
        { who: 'dex', text: 'And how many of them have we finished?' },
        { who: 'caption', text: 'Nobody answers. Keisha picks up one settlement and does not put it back: a girl named Moore, age seven.' },
        { who: 'bea', text: 'I have to go.' },
        { who: 'dex', text: 'Keisha. Do you trust me?' },
        { who: 'bea', text: 'I always have. That is the problem.' },
      ],
    },
    {
      id: 'office',
      beat: 10,
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Evermore tower, the top floor, after midnight. Keisha stands at Royce Myers\'s desk with the settlement in her hand. A glass dish on the desk holds three violet shards.' },
        { who: 'vance', text: 'You want your sister back, Keisha. I want my son. One more episode, and we both get what we were promised.' },
        { who: 'bea', text: 'They are people, Royce. All of them.' },
        { who: 'caption', text: 'The office lights die. In the dark window, Royce Myers\'s reflection is a cracked porcelain mask, and it is smiling at her.' },
        { who: 'achrom', text: 'Every season needs a betrayal. Pink always was the brightest thing in the room, especially to Marco\'s eyes, and that much hasn\'t changed. That\'s why I cast you, Keisha.' },
      ],
    },
    {
      id: 'next-time',
      beat: 10,
      chapter: 'Next time on',
      art: 'next-time',
      lines: [
        { who: 'announcer', text: 'Next time on Spectrum Five!: "Series Finale". Four of them, one empty seat, and the biggest night Evermore has ever had.' },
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
        { who: 'caption', text: 'Three of them against a lobby full of Greylings, live. Leon watches from the mezzanine.' },
        { who: 'dex', text: 'Together, then. Colorburst!' },
      ],
    },
    { scene: 'confront' },
    {
      phase: 1,
      beat: 4,
      chapter: 'Inklash',
      intro: [
        { who: 'caption', text: 'Every third round, Inklash\'s brushes sweep the crew and swap their colours, so the mixes change. Read the cards before you mix.' },
        { who: 'caption', text: 'Evermore booked tonight into a bigger time slot. The better last week\'s ratings, the tougher the monster, and the more a showy finish pays.' },
      ],
    },
    { scene: 'maths' },
    { scene: 'combine' },
    {
      phase: 2,
      beat: 7,
      intro: [
        { who: 'caption', text: 'Evermore Tower is right behind it, and the night shift is still inside.' },
        { who: 'theo', text: 'If the tower falls, who signs my cheque?' },
      ],
    },
    { scene: 'window' },
    { scene: 'office' },
    { scene: 'next-time' },
  ],
  arrivals: {
    3: [
      { who: 'caption', text: 'Leon vaults the mezzanine rail with a green morpher he swore he threw in a canal in 2007.' },
      { who: 'theo', text: 'For the record, I am here under protest.' },
      { who: 'dex', text: 'Leon!' },
      { who: 'theo', text: 'And for a cut. We talk numbers after. Colorburst!' },
    ],
  },
  retake: [{ who: 'caption', text: 'Rewind. Take two.' }],
};
