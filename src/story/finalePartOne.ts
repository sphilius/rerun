import type { EpisodeScript } from './types';
import { COLOSSUS } from '../sim/names';

/**
 * Episode 5, "Rerun" (R50, Season 1 on the owner's Story Grid, signed off 12 Dec; the id stays
 * `finale-part-one` so saves keep their place): the midpoint. All five on Stage 4. Loopwyrm replays the 2006
 * finale taping, and each of them sees their own night: Marco runs; Keisha tells her sister Lisa to wait in
 * the front row. They let it run one more round to see the audience turn grey, then break it: their best
 * fight, a false high. Keisha sees Lisa in the bleachers and says nothing.
 */
export const FINALE_PART_ONE: EpisodeScript = {
  episode: 'finale-part-one',
  number: 5,
  title: 'Rerun',
  speakers: { monster: 'Loopwyrm' },
  scenes: [
    {
      id: 'countdown',
      beat: 1,
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Evermore tower, the top floor. A clock on the wall counts down to the most-watched broadcast in Evermore\'s history. Royce Myers is alone with it.' },
        { who: 'achrom', text: 'The finale, at last. No cancellations this time. And when it ends, it ends in fire and ash. There\'s no escaping it.' },
      ],
    },
    {
      id: 'reruns',
      beat: 2,
      art: 'stage4-reruns',
      lines: [
        { who: 'caption', text: 'Stage 4, where it started. Every monitor on the lot plays the 2006 finale taping at once, over and over, and the colour is gone from everything outside. Greylings fill the bleachers, watching. Five heroes walk in.' },
      ],
    },
    {
      id: 'confront',
      beat: 4,
      art: 'rerun',
      lines: [
        { who: 'caption', text: 'The monitors pull together into a serpent-man with two trailing tails, stitched out of every frame the season ever aired. A shard glows in his chest.' },
        { who: 'monster', text: 'Again. And again. And again.' },
        { who: 'dex', text: 'Then do something we have never done.' },
      ],
    },
    {
      id: 'replay',
      beat: 5,
      chapter: 'The replay',
      art: 'stage4-reruns',
      lines: [
        { who: 'caption', text: 'Loopwyrm\'s tails wrap the stage, and the 2006 taping plays out around them, life size. Smoke under the bleachers. A younger Marco shoulders the stage door and runs, the cast behind him.' },
        { who: 'dex', text: 'I ran. Twenty years I told people I went back in. I ran.' },
        { who: 'caption', text: 'An eighteen-year-old Keisha crouches by a seven-year-old in a pink lanyard in the front row, seat A1.' },
        { who: 'bea', text: 'Wait right here, Lisa. I will be right back.' },
        { who: 'caption', text: 'A younger Dolly leads the kids\' chant: "Stay in your seats!" The grey starts in the front row and climbs, seat by seat.' },
        { who: 'theo', text: 'Break it. Marco, break it.' },
        { who: 'dex', text: 'One more round. We need to see where they went.' },
        { who: 'caption', text: 'The grey goes up through the lighting rig and out, toward a violet light high above the city. Then Loopwyrm swells and climbs the broadcast mast.' },
        { who: 'monster', text: 'I know how this one ends.' },
      ],
    },
    {
      id: 'combine',
      beat: 6,
      art: 'garage-five',
      lines: [
        { who: 'theo', text: 'For Tamika Hollis. Seat C7.' },
        { who: 'caption', text: `A pink moth unfolds over the lot. Mantis, Whirligig, Firefly, Weevil and Moth lock together into the real ${COLOSSUS}, five seats, five of them.` },
      ],
    },
    {
      id: 'front-row',
      beat: 9,
      chapter: 'Front row',
      art: 'bleachers',
      lines: [
        { who: 'caption', text: 'Loopwyrm is down, and the monitors are dark. In the front row of the bleachers, a Greyling in a child\'s pink lanyard swings her feet. Keisha looks at her for a long time.' },
        { who: 'dex', text: 'Keisha?' },
        { who: 'bea', text: 'Good show. That was a good show.' },
      ],
    },
    {
      id: 'hit',
      beat: 10,
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Evermore tower. The overnight numbers fill the wall, the best of the season. In the dark window, Royce Myers\'s reflection is the mask.' },
        { who: 'achrom', text: 'Finally. A hit.' },
      ],
    },
    {
      id: 'next-time',
      beat: 10,
      chapter: 'Next time on',
      art: 'next-time',
      lines: [{ who: 'announcer', text: 'Next time on Spectrum Five!: "The Notes". Somebody on the crew has been reporting to Evermore since the Pilot.' }],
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
        { who: 'vance', text: 'It has seen all your best stuff. Show it something new.' },
        { who: 'caption', text: 'Loopwyrm has your best mixes from episodes 1 to 4 on its reel: a rerun pays half. Every third round it plays one back at the team, unless you show it a mix it has not seen first.' },
      ],
    },
    { scene: 'replay' },
    { scene: 'combine' },
    {
      phase: 1,
      beat: 7,
      intro: [
        { who: 'caption', text: 'The broadcast mast is right behind it.' },
        { who: 'priya', text: 'If the mast falls, it falls on the city.' },
      ],
    },
    { scene: 'front-row' },
    { scene: 'hit' },
    { scene: 'next-time' },
  ],
  arrivals: {},
  retake: [{ who: 'caption', text: 'Rewind. Take two.' }],
};
