import type { EpisodeScript } from './types';
import { COLOSSUS } from '../sim/names';

/**
 * Episode 8, "Series Finale" (R12; R50, Season 1 on the owner's Story Grid,
 * signed off 12 Dec: the climactic finale and the thematic resolution). Achrom
 * goes live from Stage 4, the crew fights through the Greylings and then
 * Achrom himself, and he makes his offer before the choice.
 */
export const SERIES_FINALE: EpisodeScript = {
  episode: 'series-finale',
  number: 8,
  title: 'Series Finale',
  speakers: { monster: 'Lord Achrom' },
  scenes: [
    {
      id: 'previously',
      beat: 1,
      chapter: 'Previously on',
      art: 'stage4-reruns',
      lines: [
        { who: 'caption', text: `Previously on Spectrum Five!: Keisha's morpher woke clean pink, five seats in the ${COLOSSUS} brought Spoolwick down, and the crew took the 2006 master tape out of Evermore's vault.` },
        { who: 'caption', text: 'Then every screen in the city showed the mask, and an invitation: Stage 4, live at eight.' },
      ],
    },
    {
      id: 'on-air',
      beat: 9,
      art: 'mast',
      lines: [
        { who: 'caption', text: 'Stage 4, eight o\'clock. Every seat in the bleachers is full of Greylings. Lisa Moore swings her feet in A1. Lord Achrom steps out of the monitors onto the stage.' },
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
        { who: 'caption', text: 'Colour rolls back across the skyline. On Stage 4, the Greylings\' porcelain faces crack and fall away, and the people under them stand up, twenty years older. Out in the city, the ones nobody ever fought walk out of the dark and head for home.' },
        { who: 'caption', text: '{home} of the 213 make it home tonight. The others went to ash, and no broken mask brings them back.' },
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
        { who: 'theo', text: 'So much for clause two.' },
        { who: 'priya', text: 'Look at them, Leon. They are still bowing.' },
      ],
    },
    {
      id: 'end-credits',
      beat: 10,
      ending: 'end',
      art: 'dark-city',
      lines: [
        { who: 'caption', text: 'Later. Five old actors sit on the Colossus\'s foot with Danny Myers and a flask of bad coffee. Walt is there on a cane. Lisa Moore, twenty-seven now and seven inside, has her arm through Keisha\'s. No cameras.' },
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
        { who: 'caption', text: 'In the dark behind the screens, a new shape waits for its cue: a cat made of dusk.' },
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
        { who: 'dex', text: 'Down them. Don\'t break them. Five suits this time.' },
      ],
    },
    {
      phase: 1,
      beat: 9,
      chapter: 'Lord Achrom',
      intro: [
        { who: 'caption', text: 'Lord Achrom steps down onto Stage 4, where the 2006 finale was never finished. His porcelain mask takes any blow from the front: half damage. Get round him.' },
        { who: 'caption', text: 'Every third round he drains the colour from the suited hero nearest him, and the suit comes off. Guard that round to keep it. Hit him from behind, on the crack, and the cameras love it.' },
        { who: 'bea', text: 'Get behind him. The crack.' },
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
