import type { SaveData } from '../../save/save';
import { SEASON, hasAired } from '../../story';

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
  };
}

/** Whether this episode is the last one that has aired, so its end card closes the season so far. */
export function isLastAired(id: string): boolean {
  const aired = SEASON.filter((e) => hasAired(e.id));
  return aired[aired.length - 1]?.id === id;
}
