import { GREYLINGS, type SaveData } from '../../save/save';
import { SEASON, hasAired } from '../../story';
import { EPISODES, SIGHTINGS } from '../../sim/episode';
import { sightingRecord } from './sightingRecord';

/**
 * The season so far (R4.9): the aired episodes, which have been watched, and
 * the season score, the sum of each aired episode's best. Pure, for the home
 * screen and the end card of the last aired episode.
 */
export interface SeasonSummary {
  aired: number;
  watched: number;
  score: number;
  /** Every aired episode has a won run. */
  complete: boolean;
  episodes: { number: number; title: string; best: number | null; slot: string | null }[];
  /** R6: the ending the finale's best run took, once the finale is watched. */
  ending: 'end' | 'record' | null;
  /** R8.13: of the 2006 audience, how many will come home: everyone but the Greylings destroyed in each episode's last won run, and (R11) in each sighting's. */
  comingHome: number;
  /** R50, Royce's notes: episodes whose last won run finished as many Greylings as the note asked. */
  notesKept: number;
}

export function seasonSummary(save: SaveData): SeasonSummary {
  const episodes = SEASON.filter((e) => hasAired(e.id)).map((e) => {
    const rec = save.episodes[e.id];
    return { number: e.number, title: e.title, best: rec ? rec.bestScore : null, slot: rec?.slot ?? null };
  });
  const watched = episodes.filter((e) => e.best !== null).length;
  return {
    aired: episodes.length,
    watched,
    score: episodes.reduce((n, e) => n + (e.best ?? 0), 0),
    complete: episodes.length > 0 && watched === episodes.length,
    episodes,
    ending: SEASON.map((e) => save.episodes[e.id]?.ending).find((x) => x !== undefined) ?? null,
    notesKept: SEASON.filter((e) => {
      const note = EPISODES[e.id]?.note;
      return note !== undefined && (save.episodes[e.id]?.finished?.length ?? 0) >= note;
    }).length,
    comingHome: GREYLINGS - new Set([...SEASON.flatMap((e) => save.episodes[e.id]?.lost ?? []), ...SIGHTINGS.flatMap((s) => sightingRecord(save, s)?.lost ?? [])]).size,
  };
}

/** R6: the season's ending in a few words, for Evermore. */
export const ENDING_NAMES = { end: 'the true ending', record: 'renewed for season 2' } as const;

/** Whether this episode is the last one that has aired, so its end card closes the season so far. */
export function isLastAired(id: string): boolean {
  const aired = SEASON.filter((e) => hasAired(e.id));
  return aired[aired.length - 1]?.id === id;
}

/** R6: what the finale's ending was, on its end card. */
export function endingLine(ending: 'end' | 'record', bonus: number, seen: number): string {
  const which =
    ending === 'end'
      ? 'You ended the broadcast: the true ending. Spectrum Five! is off the air for good.'
      : `You went for record ratings: +${bonus}. Evermore renewed the show, and something is coming back.`;
  return `${which} ${seen >= 2 ? 'You have seen both endings.' : 'There is another ending.'}`;
}

/** R50: every Greyling a won episode finished on camera this season (each once): Achrom's ash. */
export const finishedSoFar = (save: SaveData): number => new Set(SEASON.flatMap((e) => save.episodes[e.id]?.finished ?? [])).size;
