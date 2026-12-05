import type { EpisodeScript } from './types';
import { COLOSSUS } from '../sim/names';

/**
 * Episode 4, "Series Finale, Part 1" (R12): the first half of the R7/R8
 * finale, split in two on the owner's card (3 Dec). Keisha turns, Loopwyrm
 * replays your best mixes with all five on Stage 4, it grows up the broadcast
 * mast, and the real Colossus brings it down. Then the mask comes back.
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
        { who: 'achrom', text: 'The finale, at last. No cancellations this time. And when it ends, it ends in fire and ash. There\'s no escaping it.' },
      ],
    },
    {
      id: 'reruns',
      beat: 2,
      art: 'stage4-reruns',
      lines: [
        { who: 'caption', text: 'Stage 4, where it started. Every monitor on the lot plays Spectrum Five! at once, over and over, and the colour is gone from everything outside. Greylings fill the bleachers, watching. Four heroes. A fifth suit hangs on the rail.' },
      ],
    },
    {
      id: 'confront',
      beat: 4,
      art: 'rerun',
      lines: [
        { who: 'caption', text: 'The monitors pull together into a serpent-man with two trailing tails, stitched out of every frame the season ever aired. The last shard glows in his chest.' },
        { who: 'monster', text: 'Again. And again. And again.' },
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
        { who: 'caption', text: `A pink moth unfolds over the lot. Mantis, Whirligig, Firefly, Weevil and Moth lock together into the real ${COLOSSUS} for the first time, five seats, five of them.` },
      ],
    },
    {
      id: 'to-be-continued',
      beat: 10,
      chapter: 'To be continued',
      art: 'mast',
      lines: [
        { who: 'caption', text: 'Loopwyrm is down. Its shard streaks straight to the top of Evermore tower. On every screen in the city, Royce Myers\'s face cracks like porcelain, and the mask underneath closes, whole again.' },
      ],
    },
    {
      id: 'next-time',
      beat: 10,
      chapter: 'Next time on',
      art: 'next-time',
      lines: [{ who: 'announcer', text: 'Next time on Spectrum Five!: "Series Finale, Part 2". The villain who never got his ending.' }],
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
        { who: 'dex', text: 'Colorburst!' },
        { who: 'caption', text: 'Loopwyrm has your best mixes from episodes 1 to 3 on its reel: a rerun pays half. Every third round it plays one back at the team, unless you show it a mix it has not seen first.' },
      ],
    },
    { scene: 'grow' },
    { scene: 'combine' },
    {
      phase: 1,
      beat: 7,
      intro: [
        { who: 'caption', text: 'The broadcast mast is right behind it. If it falls, it falls on the city.' },
      ],
    },
    { scene: 'to-be-continued' },
    { scene: 'next-time' },
  ],
  arrivals: {
    4: [
      { who: 'caption', text: 'The studio doors bang open. Keisha Moore, lanyard torn off, the pink morpher in her hand.' },
      { who: 'bea', text: 'He has my sister, Marco. He has all of them.' },
      { who: 'bea', text: 'Colorburst!' },
    ],
  },
  retake: [{ who: 'caption', text: 'Rewind. Take two.' }],
};
