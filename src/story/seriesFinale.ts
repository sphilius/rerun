import type { EpisodeScript } from './types';

/**
 * Episode 4, "Series Finale", on the owner's ten classic beats. A placeholder
 * draft: every line is for the owner to rewrite. Bea chooses the team and goes
 * off-script live; The Rerun knows every move the team made this season; Theo
 * gives up his cut; the five morph together for the first time; and the
 * finale's choice ends the broadcast or keeps it on air for record ratings.
 */
export const SERIES_FINALE: EpisodeScript = {
  episode: 'series-finale',
  number: 4,
  title: 'Series Finale',
  speakers: { monster: 'The Rerun' },
  scenes: [
    {
      id: 'countdown',
      beat: 1,
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Halcyon tower, the top floor. A clock on the wall counts down to the most-watched broadcast in Halcyon\'s history.' },
        { who: 'vance', text: 'Forty million tonight, Bea. Forty-five if they lose. Stand next to me when the red light comes on.' },
        { who: 'bea', text: 'And if they win?' },
        { who: 'vance', text: 'Then we renew. That is the only ending I have budgeted for.' },
      ],
    },
    {
      id: 'reruns',
      beat: 2,
      art: 'stage4-reruns',
      lines: [
        { who: 'caption', text: 'Stage 4, where it started. Every monitor on the lot is playing Prism Squad! at once: the Pilot, the party, the lobby, over and over.' },
        { who: 'theo', text: 'Halcyon is running the whole season back to back. No royalties, naturally.' },
        { who: 'caption', text: 'The Extras walk out of the reruns. Four of them this time. Bea is not answering her phone.' },
      ],
    },
    {
      id: 'confront',
      beat: 4,
      art: 'rerun',
      lines: [
        { who: 'caption', text: 'The monitors pull together into one shape, stitched out of every frame the season ever aired.' },
        { who: 'monster', text: 'Previously, on Prism Squad!: everything. I have seen every episode. I have seen all of your moves.' },
        { who: 'priya', text: 'It is playing our fights back. Anything we have done before, it has the tape.' },
        { who: 'dex', text: 'Then we do something we have never done.' },
      ],
    },
    {
      id: 'grow',
      beat: 5,
      art: 'mast',
      lines: [
        { who: 'caption', text: 'The Rerun climbs the Halcyon broadcast mast, the one that sends the show to every screen in the city, and it grows with every viewer that tunes in.' },
        { who: 'monster', text: 'Stay tuned.' },
      ],
    },
    {
      id: 'combine',
      beat: 6,
      art: 'garage-five',
      lines: [
        { who: 'theo', text: 'Keep the twenty percent. Put it in the robot.' },
        { who: 'sunny', text: 'Theo Park, turning down money. On camera.' },
        { who: 'theo', text: 'Do not make it a thing.' },
        { who: 'caption', text: 'Back to the garage, then five of them in a cockpit built for five, for the first time in twenty years.' },
      ],
    },
    {
      id: 'on-air',
      beat: 9,
      art: 'mast',
      lines: [
        { who: 'caption', text: 'The Rerun is down. The mast is still broadcasting, and the viewer count is still climbing.' },
        { who: 'vance', text: 'Bea, this is the biggest night television has ever had. Keep it on air and Halcyon renews the show. All of you, for as long as you want.' },
        { who: 'priya', text: 'Every viewer makes the next one bigger. If it stays on, they keep coming.' },
        { who: 'bea', text: 'It is your call too. All five of us.' },
      ],
    },
    {
      id: 'end-dark',
      beat: 9,
      ending: 'end',
      art: 'dark-city',
      lines: [
        { who: 'caption', text: 'Bea pulls the feed. Across the city, every screen goes dark at once. The viewer count stops, then falls to nothing.' },
        { who: 'dex', text: 'Best episode we ever did. Nobody saw the end.' },
        { who: 'sunny', text: 'We saw it.' },
      ],
    },
    {
      id: 'record-renewed',
      beat: 9,
      ending: 'record',
      art: 'renewal',
      lines: [
        { who: 'caption', text: 'The mast stays on. The count passes fifty million, and Halcyon\'s logo fills every screen: renewed.' },
        { who: 'theo', text: 'So. About my twenty percent.' },
        { who: 'priya', text: 'Look at the count, Theo. Look how big it is.' },
      ],
    },
    {
      id: 'end-credits',
      beat: 10,
      ending: 'end',
      art: 'dark-city',
      lines: [
        { who: 'caption', text: 'Later, five old actors sit on the Titan\'s foam foot and share one cold slice of birthday cake. No cameras.' },
        { who: 'bea', text: 'Vance called. He says I am fired.' },
        { who: 'dex', text: 'Welcome back to the show.' },
        { who: 'caption', text: 'Prism Squad! (2006 to 2026). Cancelled, again. For good this time.' },
      ],
    },
    {
      id: 'record-stinger',
      beat: 10,
      ending: 'record',
      art: 'vance-office',
      lines: [
        { who: 'caption', text: 'Vance\'s office, after midnight. The overnight numbers fill the wall.' },
        { who: 'vance', text: 'Season two.' },
        { who: 'caption', text: 'On every screen behind him, the static is getting louder. Something with a lot of episodes in it is waiting to come out.' },
        { who: 'vance', text: 'All going as planned.' },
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
        { who: 'caption', text: 'Four of them against a stage full of Extras. A fifth suit hangs on the rail, unclaimed.' },
        { who: 'dex', text: 'Refract!' },
      ],
    },
    { scene: 'confront' },
    {
      phase: 1,
      beat: 4,
      chapter: 'The Rerun',
      intro: [
        { who: 'caption', text: 'The Rerun has your best runs from episodes 1 to 3 on its reel. A mix on its reel is a rerun: half ratings, and no flair as the final blow.' },
        { who: 'caption', text: 'Every third round it airs a clip of one back at the whole team. Show it a mix it has not seen first, and the crowd boos the clip off. Then it learns that one too.' },
      ],
    },
    { scene: 'grow' },
    { scene: 'combine' },
    {
      phase: 2,
      beat: 7,
      intro: [
        { who: 'caption', text: 'The broadcast mast is right behind it. If it falls, the city goes dark the hard way.' },
        { who: 'bea', text: 'I have never done this part.' },
        { who: 'dex', text: 'None of us have. Punch the big one.' },
      ],
    },
    { scene: 'on-air' },
    {
      choice: true,
      beat: 9,
      chapter: 'The choice',
      prompt: [{ who: 'caption', text: 'End the broadcast, or go for record ratings?' }],
    },
    { scene: 'end-dark' },
    { scene: 'record-renewed' },
    { scene: 'end-credits' },
    { scene: 'record-stinger' },
  ],
  arrivals: {
    4: [
      { who: 'caption', text: 'The studio doors bang open. Bea Lindqvist, still in her Halcyon lanyard, the pink morpher in her hand, live on her own network.' },
      { who: 'bea', text: 'Vance wanted me on his side tonight. I picked one.' },
      { who: 'dex', text: 'Bea!' },
      { who: 'bea', text: 'All five, then. Refract!' },
    ],
  },
  retake: [{ who: 'director', text: 'Cut! Going again. Nobody leaves until the finale is in the can.' }],
};
