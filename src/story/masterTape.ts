import type { EpisodeScript } from './types';
import { COLOSSUS } from '../sim/names';

/**
 * Episode 7, "Master Tape" (R50, Season 1 on the owner's Story Grid, signed off 12 Dec): the proactive turning
 * point. Keisha comes to Leon's door with what Achrom told her: the 2006 master tape is still running in
 * Evermore's vault, and it keeps the audience in their seats. Four go in; Spoolwick, a moth tailor, guards it.
 * Keisha steps between Spoolwick's needles and Leon with nothing in her hands, and her shard tears out of
 * Royce's dish and wakes clean pink. Leon lets her back in.
 */
export const MASTER_TAPE: EpisodeScript = {
  episode: 'master-tape',
  number: 7,
  title: 'Master Tape',
  speakers: { monster: 'Spoolwick' },
  scenes: [
    {
      id: 'door',
      beat: 1,
      art: 'leon-flat',
      lines: [
        { who: 'caption', text: 'Leon Thompson\'s flat, two in the morning. A knock. Keisha, without a morpher. The other three are already inside.' },
        { who: 'theo', text: 'No.' },
        { who: 'bea', text: 'The 2006 master tape. The finale never ended, so the tape never stopped. It is still running in Evermore\'s vault. While it plays, they stay in their seats.' },
        { who: 'priya', text: 'How do you know?' },
        { who: 'bea', text: 'He told me. He likes telling me things, now that I am no use to him.' },
        { who: 'dex', text: 'Then we go and get it.' },
        { who: 'theo', text: 'With her?' },
        { who: 'dex', text: 'With her.' },
      ],
    },
    {
      id: 'vault',
      beat: 2,
      art: 'monitor-cracks',
      lines: [
        { who: 'caption', text: 'Evermore\'s archive, sub-level three. The Greylings at the vault door are grey all the way through, and they leave ash where they step.' },
        { who: 'sunny', text: 'Those are ours. The ones we finished for Royce\'s notes. He put them back together.', notes: 'kept' },
        { who: 'sunny', text: 'Not ours, mostly. The ones the monsters took. He put them back together.', notes: 'ignored' },
      ],
    },
    {
      id: 'tailor',
      beat: 4,
      art: 'rerun',
      lines: [
        { who: 'caption', text: 'The vault opens on twenty years of shelves eaten to lace. A tall moth tailor unfolds from them, needle fingers clicking, the master tape wound on the spools at its belt, a violet shard at its throat.' },
        { who: 'monster', text: 'Mind the hem. I have been mending this show for twenty years.' },
        { who: 'monster', text: 'Hold still, darling. This hem is a disgrace.' },
      ],
    },
    {
      id: 'grow',
      beat: 5,
      art: 'grow',
      lines: [
        { who: 'caption', text: 'The violet pulse comes from the top of the tower, right overhead. Spoolwick swells up through the archive and out of Evermore\'s car park, spools spinning.' },
        { who: 'monster', text: 'From the top!' },
      ],
    },
    {
      id: 'combine',
      beat: 6,
      art: 'garage-five',
      lines: [
        { who: 'bea', text: 'The moth is still mine.' },
        { who: 'caption', text: `Five mechs, five pilots. The ${COLOSSUS} stands up in Evermore\'s car park, in front of its own tower.` },
      ],
    },
    {
      id: 'tape',
      beat: 9,
      chapter: 'The tape',
      art: 'evidence',
      lines: [
        { who: 'caption', text: 'After. The master tape in Marco\'s hands, still running on its own: the last thirty seconds of 2006, over and over.' },
        { who: 'priya', text: 'If we cut it, we do not know what happens to them.' },
        { who: 'theo', text: 'If we leave it, we know.' },
        { who: 'dex', text: 'Not yet. Not until they have seen it end.' },
      ],
    },
    {
      id: 'live-at-eight',
      beat: 10,
      art: 'stage4-reruns',
      lines: [
        { who: 'caption', text: 'Every screen in the city at once: the cracked porcelain mask, Royce Myers\'s suit below it.' },
        { who: 'achrom', text: 'You have something of mine. Bring it to Stage 4. We go live at eight.' },
        { who: 'caption', text: 'On Stage 4, the bleachers fill, seat by seat.' },
      ],
    },
    {
      id: 'next-time',
      beat: 10,
      chapter: 'Next time on',
      art: 'next-time',
      lines: [
        { who: 'announcer', text: 'Next time on Spectrum Five!: "Series Finale". The villain who never got his ending.' },
      ],
    },
  ],
  order: [
    { scene: 'door' },
    { scene: 'vault' },
    {
      phase: 0,
      beat: 3,
      chapter: 'The vault door',
      intro: [
        { who: 'dex', text: 'Four of us. Keisha, stay behind me. Colorburst!' },
      ],
      firstDown: [
        { who: 'caption', text: 'This one does not go down. It comes apart into ash, and the ash crawls back toward the vault.' },
        { who: 'theo', text: 'Seat C7 was one of those.' },
      ],
    },
    { scene: 'tailor' },
    {
      phase: 1,
      beat: 4,
      chapter: 'Spoolwick',
      intro: [
        { who: 'priya', text: 'It stitches every third round. Hit it hard before the needle comes round.' },
      ],
    },
    { scene: 'grow' },
    { scene: 'combine' },
    {
      phase: 2,
      beat: 7,
      intro: [
        { who: 'caption', text: 'Evermore Tower is right behind it.' },
        { who: 'sunny', text: 'Night shift is still in there.' },
      ],
    },
    { scene: 'tape' },
    { scene: 'live-at-eight' },
    { scene: 'next-time' },
  ],
  arrivals: {
    4: [
      { who: 'caption', text: 'Spoolwick\'s needles go for Leon\'s blind side. Keisha steps in front of them with nothing in her hands.' },
      { who: 'caption', text: 'Eleven floors up, the glass dish on Royce\'s desk cracks. A pink light tears down through the tower and into her hand. Clean pink, this time.' },
      { who: 'bea', text: 'Colorburst!' },
      { who: 'theo', text: 'Welcome back.' },
    ],
  },
  retake: [{ who: 'caption', text: 'Rewind. Take two.' }],
};
