import { SCRIPTS } from './scripts';
import type { EpisodeScript } from './types';

/**
 * The mini-season as Evermore lists it: four episodes, each with its tile text.
 * An episode has aired once it has a script (and the sim has its phases);
 * until then its tile shows the teaser. Placeholder text for the owner to rewrite.
 */
export interface SeasonEpisode {
  id: string;
  number: number;
  title: string;
  /** One line under the tile, streaming style. */
  synopsis: string;
  monster: string;
  /** Shown on a tile that has not aired yet. */
  teaser: string;
  /** Ratings that earn an A for popularity: about the style bot's median (R2.9: 193 in the Pilot; R4.5: 279 in episode 2; R4.7: 365 in episode 3 at audience level 0; R6.5: 636 in episode 4 at level 0 with the written reel, record ratings taken; R8.11: 865 with Lord Achrom's fight, scaled by the bots' 495 to 675; R9.5: Spectrum Panels shorten the fights, so 180, 250 and 275 are the new medians, and episode 4 scales again with the bots' 675 to 687; R49: single Greylings, camera crews and longer fights, so 160, 295, 290, 315 and 335, the style bot's medians over 100 runs). */
  par: number;
  /** Estimated seconds of each playable phase, for chapter widths (R29: the style bot's medians at the owner's measured pace). */
  phaseSeconds: readonly number[];
}

export const SEASON: readonly SeasonEpisode[] = [
  {
    id: 'pilot',
    par: 160,
    number: 1,
    title: 'Pilot',
    synopsis: 'Twenty years after the cancellation, a monster walks out of a monitor on Stage 4. Marco Reyes still has the morpher.',
    monster: 'Solvent',
    teaser: 'A stunt double, a laugh track, and a robot made of foam.',
    phaseSeconds: [23, 89, 20],
  },
  {
    id: 'previously-on',
    par: 295,
    number: 2,
    title: 'Previously On',
    synopsis: 'Dolly Albright still plays Yellow at birthday parties. This Saturday, the party bites back.',
    monster: 'Gargolem',
    teaser: 'Dolly Albright still plays Yellow at birthday parties every Saturday. This Saturday, the party bites back.',
    phaseSeconds: [23, 167, 20],
  },
  {
    id: 'cliffhanger',
    par: 290,
    number: 3,
    title: 'Cliffhanger',
    synopsis: 'Leon Thompson will fight for a cut of the revenue. Someone at Evermore is caught on camera.',
    monster: 'Inklash',
    teaser: 'The static is getting louder. Leon wants his cut. Someone at Evermore is caught on camera.',
    phaseSeconds: [37, 172, 20],
  },
  {
    id: 'finale-part-one',
    par: 315,
    number: 4,
    title: 'Series Finale, Part 1',
    synopsis: 'Keisha has to choose a side. Loopwyrm knows every move you made this season, and the broadcast mast is next.',
    monster: 'Loopwyrm',
    teaser: 'All five suit up together for the first time. The monster has seen every episode.',
    phaseSeconds: [199, 19],
  },
  {
    id: 'series-finale',
    par: 335,
    number: 5,
    title: 'Series Finale, Part 2',
    synopsis: 'The mask is back on every screen in the city. The villain who never got his ending wants one tonight.',
    monster: 'Lord Achrom',
    teaser: 'The mask is back on every screen in the city. Somebody has been waiting twenty years for this.',
    phaseSeconds: [78, 169],
  },
];

/** R12: the two parts of the finale share its title card. */
export const cardOf = (id: string): string => (id === 'finale-part-one' ? 'series-finale' : id);

export function scriptFor(id: string): EpisodeScript | undefined {
  return SCRIPTS[id];
}

export function hasAired(id: string): boolean {
  return scriptFor(id) !== undefined;
}

/** The episode after this one in the season, aired or not. */
export function nextEpisode(id: string): SeasonEpisode | undefined {
  const i = SEASON.findIndex((e) => e.id === id);
  return i >= 0 ? SEASON[i + 1] : undefined;
}

/** Names of the owner's ten classic beats, for chapter marks. */
export const BEAT_NAMES: Record<number, string> = {
  1: 'Cold open',
  2: 'The threat',
  3: 'Foot soldiers',
  4: 'The monster',
  5: 'It grows',
  6: 'Combine',
  7: 'Giant fight',
  8: 'Last stand',
  9: 'The tag',
  10: 'Stinger',
};

export interface Chapter {
  /** Index into the script's running order. */
  step: number;
  beat: number;
  label: string;
  /** Share of the episode's estimated length, 0 to 1; the chapters sum to 1. */
  width: number;
  /** Where the chapter starts, 0 to 1. */
  start: number;
}

/** Seconds the owner spends on a story line (R29: the median of 78 lines in the 5 Dec playtest; the guess before it was 4). */
export const LINE_SECONDS = 1.2;

/** Seconds a placeholder player spends on the finale's choice (R6). */
export const CHOICE_SECONDS = 15;

/** The episode's running order as chapters, one per step, sized by estimated time, like marks on a streaming scrubber. */
export function chapters(script: EpisodeScript, phaseSeconds: readonly number[]): Chapter[] {
  const secs = script.order.map((st) => {
    if ('scene' in st) return LINE_SECONDS * (script.scenes.find((s) => s.id === st.scene)?.lines.length ?? 1);
    if ('choice' in st) return CHOICE_SECONDS;
    return (phaseSeconds[st.phase] ?? 60) + LINE_SECONDS * st.intro.length;
  });
  const total = secs.reduce((a, b) => a + b, 0) || 1;
  let at = 0;
  return script.order.map((st, i) => {
    const scene = 'scene' in st ? script.scenes.find((s) => s.id === st.scene) : undefined;
    const beat = 'scene' in st ? (scene?.beat ?? 1) : st.beat;
    const named = 'scene' in st ? scene?.chapter : st.chapter;
    const width = secs[i]! / total;
    const ch = { step: i, beat, label: named ?? BEAT_NAMES[beat] ?? `Beat ${beat}`, width, start: at };
    at += width;
    return ch;
  });
}
