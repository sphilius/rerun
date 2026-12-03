import type { EpisodeScript } from './types';

/**
 * Episode 4, "Series Finale, Part 1" (R12): the first half of the R7/R8
 * finale, split in two on the owner's card (3 Dec). Keisha turns, Loopwyrm
 * replays your best mixes with all five on Stage 4, it grows up the broadcast
 * mast, and the real Chroma Colossus brings it down. Then the mask comes back.
 */
export const FINALE_PART_ONE: EpisodeScript = {
  episode: 'finale-part-one',
  number: 4,
  title: 'Series Finale, Part 1',
  speakers: { monster: 'Loopwyrm' },
  scenes: [
    {
      id: 'countdown',
      beat: 1,
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Evermore tower, the top floor. A clock on the wall counts down to the most-watched broadcast in Evermore\'s history. The glass dish on the desk holds every shard but one.' },
        { who: 'vance', text: 'Stand next to me when the red light comes on, Keisha. Smile.' },
        { who: 'bea', text: 'Show me my sister first.' },
        { who: 'caption', text: 'He turns a monitor toward her. A Greyling in a child\'s party dress sits in a grey room, porcelain face set in a frozen laugh, swinging her feet.' },
        { who: 'vance', text: 'Front row. She has the best seat in the house.' },
        { who: 'caption', text: 'Keisha walks out. She does not look back. The red light comes on, and in the glass, the mask does not blink.' },
        { who: 'achrom', text: 'The finale, at last. No cancellations this time. And when it ends, it ends in fire and ash. There\'s no escaping it.' },
      ],
    },
    {
      id: 'reruns',
      beat: 2,
      art: 'stage4-reruns',
      lines: [
        { who: 'caption', text: 'Stage 4, where it started. Every monitor on the lot is playing Chroma Crew! at once, the Pilot, the party, the lobby, over and over, and the colour is gone from everything outside the stage door.' },
        { who: 'sunny', text: 'The whole street is grey, Cal. The whole street.' },
        { who: 'caption', text: 'The Greylings walk out of the reruns and fill the bleachers, watching, more of them than ever. Four heroes. A fifth suit hangs on the rail.' },
      ],
    },
    {
      id: 'confront',
      beat: 4,
      art: 'rerun',
      lines: [
        { who: 'caption', text: 'The monitors pull together into a serpent-man with two trailing tails, stitched out of every frame the season ever aired. The last shard glows in his chest.' },
        { who: 'monster', text: 'Again. And again. And again.' },
        { who: 'priya', text: 'It moves like us. It moves exactly like us.' },
        { who: 'dex', text: 'Then do something we have never done.' },
      ],
    },
    {
      id: 'grow',
      beat: 5,
      art: 'mast',
      lines: [
        { who: 'caption', text: 'The violet pulse comes from the top of Evermore tower this time, and nobody misses it. Loopwyrm swells and climbs the broadcast mast, the one that sends the show to every screen in the city.' },
        { who: 'monster', text: 'I know how this one ends.' },
      ],
    },
    {
      id: 'combine',
      beat: 6,
      art: 'garage-five',
      lines: [
        { who: 'theo', text: 'Keep the twenty percent. Put it in the robot. Those settlements were people.' },
        { who: 'sunny', text: 'Leon Thompson, turning down money. On camera.' },
        { who: 'theo', text: 'Do not make it a thing.' },
        { who: 'caption', text: 'A pink moth unfolds over the lot. Mantis, Whirligig, Firefly, Weevil and Moth lock together into the real Chroma Colossus for the first time, five seats, five of them.' },
      ],
    },
    {
      id: 'to-be-continued',
      beat: 10,
      chapter: 'To be continued',
      art: 'mast',
      lines: [
        { who: 'caption', text: 'Loopwyrm is down. Its shard streaks straight to the top of Evermore tower. On every screen in the city, Royce Myers\'s face cracks like porcelain, and the mask underneath closes, whole again.' },
        { who: 'caption', text: 'To be continued.' },
      ],
    },
    {
      id: 'next-time',
      beat: 10,
      chapter: 'Next time on',
      art: 'next-time',
      lines: [{ who: 'announcer', text: 'Next time on Chroma Crew!: "Series Finale, Part 2". The villain who never got his ending.' }],
    },
  ],
  order: [
    { scene: 'countdown' },
    { scene: 'reruns' },
    { scene: 'confront' },
    {
      phase: 0,
      beat: 4,
      chapter: 'Loopwyrm',
      intro: [
        { who: 'dex', text: 'Shine bright!' },
        { who: 'caption', text: 'Loopwyrm has your best runs from episodes 1 to 3 on its reel. A mix on its reel is a rerun: half ratings, and no flair as the final blow.' },
        { who: 'caption', text: 'Every third round it plays a clip of one back at the whole team. Show it a mix it has not seen first, and the clip jams. Then it learns that one too.' },
      ],
    },
    { scene: 'grow' },
    { scene: 'combine' },
    {
      phase: 1,
      beat: 7,
      intro: [
        { who: 'caption', text: 'The broadcast mast is right behind it. If it falls, it falls on the city.' },
        { who: 'bea', text: 'I have never done this part.' },
        { who: 'dex', text: 'Nobody gets hurt. That is the whole part.' },
      ],
    },
    { scene: 'to-be-continued' },
    { scene: 'next-time' },
  ],
  arrivals: {
    4: [
      { who: 'caption', text: 'The studio doors bang open. Keisha Moore, lanyard torn off, the pink morpher in her hand.' },
      { who: 'bea', text: 'He has my sister, Cal. He has all of them.' },
      { who: 'dex', text: 'Then let us go and get them.' },
      { who: 'bea', text: 'Shine bright!' },
    ],
  },
  retake: [{ who: 'caption', text: 'Rewind. Take two.' }],
};
