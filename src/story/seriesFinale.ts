import type { EpisodeScript } from './types';
import { COLOSSUS } from '../sim/names';

/**
 * Episode 5, "Series Finale, Part 2" (R12): the second half of the R7/R8
 * finale, split in two on the owner's card (3 Dec). Achrom steps out of the
 * screens, the crew fights through the Greylings and then Achrom himself, and
 * he makes his offer before the choice.
 */
export const SERIES_FINALE: EpisodeScript = {
  episode: 'series-finale',
  number: 5,
  title: 'Series Finale, Part 2',
  speakers: { monster: 'Lord Achrom' },
  scenes: [
    {
      id: 'previously',
      beat: 1,
      chapter: 'Previously on',
      art: 'stage4-reruns',
      lines: [
        { who: 'caption', text: `Previously on Spectrum Five!: Keisha put on the pink suit, and five seats in the real ${COLOSSUS} brought Loopwyrm down off the broadcast mast.` },
        { who: 'caption', text: 'Then every screen in the city showed Royce Myers\'s face cracking like porcelain.' },
      ],
    },
    {
      id: 'on-air',
      beat: 9,
      art: 'mast',
      lines: [
        { who: 'caption', text: 'Stage 4. The mask on every screen in the city closes, whole again, and Lord Achrom steps out of the monitors onto the stage.' },
        { who: 'achrom', text: 'Surprised? The villain always comes back for the finale. Two hundred and thirteen people, and you called it a fire.' },
        { who: 'achrom', text: 'Best house I ever had, fully seated, and I kept every last one. Including Royce\'s son. Royce wanted his boy back. I needed a face, and a body.' },
        { who: 'dex', text: 'Achrom. You never got your ending. That changes today!' },
        { who: 'achrom', text: 'You broke me, Marco. It took twenty years to pull myself back together. Twenty years to work out exactly how to repay you. So let us give the people an ending they will never forget!' },
      ],
    },
    {
      id: 'ultimatum',
      beat: 9,
      art: 'mast',
      lines: [
        { who: 'caption', text: 'Achrom staggers back against the mast, his mask cracked down the middle. Behind him, the broadcast light is still red.' },
        { who: 'achrom', text: 'Stay on air, and they all come home.' },
        { who: 'achrom', text: 'What\'s left of them.' },
        { who: 'achrom', text: 'Or, pull the plug, and you cancel them, too.' },
        { who: 'bea', text: 'He is lying about one of those. Marco, I do not know which.' },
      ],
    },
    {
      id: 'end-dark',
      beat: 9,
      ending: 'end',
      art: 'dark-city',
      lines: [
        { who: 'caption', text: 'Keisha pulls the feed. Every screen in the city goes dark at once. With no one watching, the mask starves, cracks, and falls apart for good.' },
        { who: 'caption', text: 'Colour rolls back across the skyline. On Stage 4, the Greylings\' porcelain faces crack and fall away, and the people under them stand up, twenty years older.' },
        { who: 'dex', text: 'Mom?' },
        { who: 'caption', text: 'A grown man in a nine-year-old\'s lanyard searches the crowd for his father. Royce Myers is not there to find.' },
      ],
    },
    {
      id: 'record-renewed',
      beat: 9,
      ending: 'record',
      art: 'renewal',
      lines: [
        { who: 'caption', text: 'The broadcast stays on. The count passes fifty million, and Evermore\'s logo fills every screen: renewed. The Greylings bow to the camera, and do not get up.' },
        { who: 'theo', text: 'So. About my twenty percent.' },
        { who: 'priya', text: 'Look at them, Leon. They are still bowing.' },
      ],
    },
    {
      id: 'end-credits',
      beat: 10,
      ending: 'end',
      art: 'dark-city',
      lines: [
        { who: 'caption', text: 'Later. Five old actors sit on the Colossus\'s foot with Danny Myers and a flask of bad coffee. Keisha\'s sister, twenty-seven now, has her arm through Keisha\'s. No cameras.' },
        { who: 'bea', text: 'Evermore called. They say I am fired.' },
        { who: 'dex', text: 'Welcome back to the show.' },
        { who: 'caption', text: 'Spectrum Five! (2006 to 2026). Cancelled, again. For good this time.' },
      ],
    },
    {
      id: 'record-stinger',
      beat: 10,
      ending: 'record',
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Royce Myers\'s office, after midnight. The overnight numbers glow on every screen on the wall. The face in the chair is Royce Myers\'s again, almost.' },
        { who: 'achrom', text: 'Season two.' },
        { who: 'caption', text: 'In the dark behind the screens, three new shapes wait for their cue: a cat made of dusk, a thing of thread and wick, a rusted knight bristling with quills.' },
        { who: 'achrom', text: 'All going as planned.' },
      ],
    },
  ],
  order: [
    { scene: 'previously' },
    { scene: 'on-air' },
    {
      phase: 0,
      beat: 9,
      chapter: 'Stage 4',
      intro: [
        { who: 'caption', text: 'Achrom raises a hand. The bleachers empty, and the Greylings stand between the crew and their villain. Every one of them had a seat in 2006.' },
        { who: 'caption', text: 'Down them, don\'t break them. Five suits this time.' },
      ],
    },
    {
      phase: 1,
      beat: 9,
      chapter: 'Lord Achrom',
      intro: [
        { who: 'caption', text: 'Lord Achrom steps down onto Stage 4, where the 2006 finale was never finished. His porcelain mask takes any blow from the front: half damage. Get round him.' },
        { who: 'caption', text: 'Every third round he drains the colour from the suited hero nearest him, and the suit comes off. Guard that round to keep it. Hit him from behind, on the crack, and the cameras love it.' },
      ],
    },
    { scene: 'ultimatum' },
    {
      choice: true,
      beat: 9,
      chapter: 'The choice',
      prompt: [{ who: 'caption', text: 'End the broadcast, or keep it on air for record ratings?' }],
    },
    { scene: 'end-dark' },
    { scene: 'record-renewed' },
    { scene: 'end-credits' },
    { scene: 'record-stinger' },
  ],
  arrivals: {},
  retake: [{ who: 'caption', text: 'Rewind. Take two.' }],
};
