import type { SaveData } from '../../save/save';
import { EPISODES } from '../../sim/episode';
import { dialFor, type Dial } from './dial';
import { reelFor, type ReelView } from './reel';
import { CAST, SEASON, chapters, hasAired, scriptFor, type Chapter, type SeasonEpisode } from '../../story';

/**
 * What the Evermore home screen shows, worked out from the season and the save.
 * Pure, so it is tested without a browser; home.ts only draws it.
 */
export type TileState = 'new' | 'watched' | 'unaired';

export interface Tile {
  ep: SeasonEpisode;
  state: TileState;
  chapters: Chapter[];
  best: number | null;
  /** Evermore's slot for the best run, once R3.8 grades it. */
  slot: string | null;
  /** 0 to 1 through the episode when it is in progress, else null. */
  progress: number | null;
  /** Tonight's audience, for an aired episode on the ratings-feed dial (R4.8). */
  dial: Dial | null;
  /** The Rerun's reel, for an aired episode with The Rerun in it (R6). */
  reel: ReelView | null;
  /** R6, the finale: the ending of the best run, and every ending seen. */
  ending: 'end' | 'record' | null;
  endings: ('end' | 'record')[];
}

export interface HomeModel {
  tiles: Tile[];
  /** The banner's main button: resume what is in progress, else the first aired episode not yet watched, else the Pilot again. */
  feature: { tile: Tile; verb: 'Play' | 'Resume' | 'Play again' };
  /** Shown as a "Continue watching" row when an episode is in progress. */
  continuing: Tile | null;
  cast: { name: string; colour: string; joins: number }[];
}

/** The episode in which each cast member joins (spine: Red and Blue ep 1, Yellow ep 2, Green ep 3, Pink ep 4). */
const JOINS = [1, 1, 2, 3, 4];

export function homeModel(save: SaveData): HomeModel {
  const tiles = SEASON.map((ep): Tile => {
    const script = scriptFor(ep.id);
    const rec = save.episodes[ep.id];
    const prog = save.inProgress?.episode === ep.id ? save.inProgress : null;
    const chs = script ? chapters(script, ep.phaseSeconds) : [];
    const progress = prog && chs.length ? (chs[Math.min(prog.step, chs.length - 1)]?.start ?? 0) : null;
    return {
      ep,
      state: !hasAired(ep.id) ? 'unaired' : rec ? 'watched' : 'new',
      chapters: chs,
      best: rec ? rec.bestScore : null,
      slot: rec?.slot ?? null,
      progress,
      dial: hasAired(ep.id) && EPISODES[ep.id] ? dialFor(EPISODES[ep.id]!, save) : null,
      reel: hasAired(ep.id) && EPISODES[ep.id] ? reelFor(EPISODES[ep.id]!, save) : null,
      ending: rec?.ending ?? null,
      endings: rec?.endings ?? [],
    };
  });
  const continuing = tiles.find((t) => t.progress !== null) ?? null;
  const fresh = tiles.find((t) => t.state === 'new');
  const feature = continuing
    ? { tile: continuing, verb: 'Resume' as const }
    : fresh
      ? { tile: fresh, verb: 'Play' as const }
      : { tile: tiles[0]!, verb: 'Play again' as const };
  return {
    tiles,
    feature,
    continuing,
    cast: CAST.map((c, i) => ({ name: c.name, colour: c.colour, joins: JOINS[i] ?? 1 })),
  };
}
