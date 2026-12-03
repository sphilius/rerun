import type { EpisodeScript } from './types';

/**
 * Episode 4, "Series Finale", on the owner's ten classic beats. R7 rewrite
 * from the owner's commentary (2 Dec): Keisha opens at Royce's side because
 * Achrom holds her sister, and turns when he shows her the girl as a
 * Greyling; Loopwyrm replays your best mixes and a fresh one jams its tape
 * (no crowd); the giant fight is about keeping the mast standing; Achrom
 * unmasks on air and makes his offer, then the choice. R8 adds the fight
 * with Achrom himself before the offer, and spreads his lines across it.
 */
export const SERIES_FINALE: EpisodeScript = {
  episode: 'series-finale',
  number: 4,
  title: 'Series Finale',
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
        { who: 'caption', text: 'The Greylings walk out of the reruns, more of them than ever. Four heroes. A fifth suit hangs on the rail.' },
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
      id: 'on-air',
      beat: 9,
      art: 'mast',
      lines: [
        { who: 'caption', text: 'Loopwyrm is down. Its shard streaks straight to the top of Evermore tower. On every screen in the city, Royce Myers\'s face cracks like porcelain, and the mask underneath closes, whole again.' },
        { who: 'achrom', text: 'Surprised? The villain always comes back for the finale. Two hundred and thirteen people, and you called it a fire.' },
        { who: 'achrom', text: 'Best house I ever had, fully seated, and I kept every last one. Including Royce\'s son. Royce wanted his boy back. I needed a face, and a body.' },
        { who: 'dex', text: 'Achrom. You never got your ending. That changes today!' },
        { who: 'achrom', text: 'You broke me, Cal. It took twenty years to pull myself back together. Twenty years to work out exactly how to repay you. So let us give the people an ending they will never forget!' },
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
        { who: 'bea', text: 'He is lying about one of those. Cal, I do not know which.' },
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
        { who: 'caption', text: 'Chroma Crew! (2006 to 2026). Cancelled, again. For good this time.' },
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
    { scene: 'countdown' },
    { scene: 'reruns' },
    {
      phase: 0,
      beat: 3,
      chapter: 'Stage 4',
      intro: [
        { who: 'caption', text: 'Four of them against a stage full of Greylings. Every one of them had a seat in 2006.' },
        { who: 'dex', text: 'Shine bright!' },
      ],
    },
    { scene: 'confront' },
    {
      phase: 1,
      beat: 4,
      chapter: 'Loopwyrm',
      intro: [
        { who: 'caption', text: 'Loopwyrm has your best runs from episodes 1 to 3 on its reel. A mix on its reel is a rerun: half ratings, and no flair as the final blow.' },
        { who: 'caption', text: 'Every third round it plays a clip of one back at the whole team. Show it a mix it has not seen first, and the clip jams. Then it learns that one too.' },
      ],
    },
    { scene: 'grow' },
    { scene: 'combine' },
    {
      phase: 2,
      beat: 7,
      intro: [
        { who: 'caption', text: 'The broadcast mast is right behind it. If it falls, it falls on the city.' },
        { who: 'bea', text: 'I have never done this part.' },
        { who: 'dex', text: 'Nobody gets hurt. That is the whole part.' },
      ],
    },
    { scene: 'on-air' },
    {
      phase: 3,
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
